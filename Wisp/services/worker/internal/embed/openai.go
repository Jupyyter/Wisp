package embed

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

// OpenAI calls the /v1/embeddings endpoint with plain net/http.
type OpenAI struct {
	apiKey  string
	model   string
	dims    int
	baseURL string
	client  *http.Client
	// BatchSize is the maximum number of inputs per API call.
	BatchSize int
}

func NewOpenAI(apiKey, model string, dims int) *OpenAI {
	return &OpenAI{
		apiKey:    apiKey,
		model:     model,
		dims:      dims,
		baseURL:   "https://api.openai.com/v1",
		client:    &http.Client{Timeout: 60 * time.Second},
		BatchSize: 64,
	}
}

func (o *OpenAI) Dimensions() int { return o.dims }

type embeddingsRequest struct {
	Model      string   `json:"model"`
	Input      []string `json:"input"`
	Dimensions int      `json:"dimensions,omitempty"`
}

type embeddingsResponse struct {
	Data []struct {
		Index     int       `json:"index"`
		Embedding []float32 `json:"embedding"`
	} `json:"data"`
	Error *struct {
		Message string `json:"message"`
		Type    string `json:"type"`
	} `json:"error"`
}

// RetryableError marks failures that are worth retrying (rate limits, 5xx, network).
type RetryableError struct{ Err error }

func (e *RetryableError) Error() string { return e.Err.Error() }
func (e *RetryableError) Unwrap() error { return e.Err }

func (o *OpenAI) Embed(ctx context.Context, texts []string) ([][]float32, error) {
	out := make([][]float32, len(texts))
	for start := 0; start < len(texts); start += o.BatchSize {
		end := min(start+o.BatchSize, len(texts))
		vecs, err := o.embedBatch(ctx, texts[start:end])
		if err != nil {
			return nil, err
		}
		copy(out[start:end], vecs)
	}
	return out, nil
}

func (o *OpenAI) embedBatch(ctx context.Context, texts []string) ([][]float32, error) {
	body, err := json.Marshal(embeddingsRequest{Model: o.model, Input: texts, Dimensions: o.dims})
	if err != nil {
		return nil, err
	}

	var lastErr error
	for attempt := 0; attempt < 4; attempt++ {
		if attempt > 0 {
			select {
			case <-ctx.Done():
				return nil, ctx.Err()
			case <-time.After(time.Duration(1<<attempt) * time.Second):
			}
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, o.baseURL+"/embeddings", bytes.NewReader(body))
		if err != nil {
			return nil, err
		}
		req.Header.Set("Authorization", "Bearer "+o.apiKey)
		req.Header.Set("Content-Type", "application/json")

		resp, err := o.client.Do(req)
		if err != nil {
			lastErr = &RetryableError{Err: err}
			continue
		}
		data, err := io.ReadAll(io.LimitReader(resp.Body, 64<<20))
		resp.Body.Close()
		if err != nil {
			lastErr = &RetryableError{Err: err}
			continue
		}
		if resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode >= 500 {
			lastErr = &RetryableError{Err: fmt.Errorf("openai embeddings: HTTP %d: %s", resp.StatusCode, truncate(data, 300))}
			continue
		}
		var parsed embeddingsResponse
		if err := json.Unmarshal(data, &parsed); err != nil {
			return nil, fmt.Errorf("openai embeddings: bad JSON: %w", err)
		}
		if resp.StatusCode != http.StatusOK || parsed.Error != nil {
			msg := truncate(data, 300)
			if parsed.Error != nil {
				msg = parsed.Error.Message
			}
			return nil, fmt.Errorf("openai embeddings: HTTP %d: %s", resp.StatusCode, msg)
		}
		if len(parsed.Data) != len(texts) {
			return nil, fmt.Errorf("openai embeddings: got %d vectors for %d inputs", len(parsed.Data), len(texts))
		}
		out := make([][]float32, len(texts))
		for _, d := range parsed.Data {
			if d.Index < 0 || d.Index >= len(out) {
				return nil, fmt.Errorf("openai embeddings: bad index %d", d.Index)
			}
			if len(d.Embedding) != o.dims {
				return nil, fmt.Errorf("openai embeddings: got %d dims, expected %d", len(d.Embedding), o.dims)
			}
			out[d.Index] = d.Embedding
		}
		return out, nil
	}
	return nil, lastErr
}

func truncate(b []byte, n int) string {
	if len(b) <= n {
		return string(b)
	}
	return string(b[:n]) + "…"
}
