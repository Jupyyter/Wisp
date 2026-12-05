// Package api is the worker's HTTP client for the app's internal job API.
//
// The worker never talks to the database directly: the app owns the schema
// and hands out leased jobs over HTTP, which keeps DB credentials out of the
// worker and lets workers run anywhere (another machine, a cheap VPS, a
// laptop) with only an URL and a shared secret.
package api

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"

	"wisp/worker/internal/chunk"
	"wisp/worker/internal/embed"
)

// Job is what POST /api/internal/jobs/next returns.
type Job struct {
	ID          string `json:"id"`
	SourceID    string `json:"sourceId"`
	WorkspaceID string `json:"workspaceId"`
	Attempt     int    `json:"attempt"`
	Source      struct {
		Type    string  `json:"type"`
		Name    string  `json:"name"`
		URL     *string `json:"url"`
		Content *string `json:"content"`
		HasFile bool    `json:"hasFile"`
	} `json:"source"`
	Embedding    embed.Config `json:"embedding"`
	Chunking     Chunking     `json:"chunking"`
	LeaseSeconds int          `json:"leaseSeconds"`
}

type Chunking struct {
	MaxChars     int `json:"maxChars"`
	OverlapChars int `json:"overlapChars"`
}

// ResultChunk is a chunk plus its vector, as the app expects it.
type ResultChunk struct {
	chunk.Chunk
	Embedding []float32 `json:"embedding"`
}

type Client struct {
	BaseURL  string
	Secret   string
	WorkerID string
	HTTP     *http.Client
}

func New(baseURL, secret, workerID string) *Client {
	return &Client{
		BaseURL:  baseURL,
		Secret:   secret,
		WorkerID: workerID,
		HTTP:     &http.Client{Timeout: 5 * time.Minute},
	}
}

// ErrUnavailable means the app could not be reached or answered 5xx.
var ErrUnavailable = errors.New("app unavailable")

func (c *Client) do(ctx context.Context, method, path string, body any, out any) error {
	var rdr io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		rdr = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.BaseURL+path, rdr)
	if err != nil {
		return err
	}
	req.Header.Set("X-Worker-Secret", c.Secret)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return fmt.Errorf("%w: %v", ErrUnavailable, err)
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(io.LimitReader(resp.Body, 16<<20))
	if err != nil {
		return fmt.Errorf("%w: %v", ErrUnavailable, err)
	}
	if resp.StatusCode >= 500 {
		return fmt.Errorf("%w: %s %s -> HTTP %d", ErrUnavailable, method, path, resp.StatusCode)
	}
	if resp.StatusCode == http.StatusUnauthorized {
		return fmt.Errorf("%s %s -> 401: WORKER_SECRET does not match the app's", method, path)
	}
	if resp.StatusCode >= 400 {
		return fmt.Errorf("%s %s -> HTTP %d: %s", method, path, resp.StatusCode, truncate(data, 300))
	}
	if out != nil && len(data) > 0 {
		if err := json.Unmarshal(data, out); err != nil {
			return fmt.Errorf("%s %s: bad JSON: %w", method, path, err)
		}
	}
	return nil
}

// LeaseNext asks for the next job; returns nil when the queue is empty.
func (c *Client) LeaseNext(ctx context.Context) (*Job, error) {
	var res struct {
		Job *Job `json:"job"`
	}
	if err := c.do(ctx, http.MethodPost, "/api/internal/jobs/next", map[string]string{"workerId": c.WorkerID}, &res); err != nil {
		return nil, err
	}
	return res.Job, nil
}

// DownloadFile fetches the uploaded file for a job.
func (c *Client) DownloadFile(ctx context.Context, jobID string) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.BaseURL+"/api/internal/jobs/"+jobID+"/file", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("X-Worker-Secret", c.Secret)
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrUnavailable, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("download file for job %s: HTTP %d", jobID, resp.StatusCode)
	}
	return io.ReadAll(io.LimitReader(resp.Body, 64<<20))
}

func (c *Client) Complete(ctx context.Context, jobID string, chunks []ResultChunk, charCount int) error {
	return c.do(ctx, http.MethodPost, "/api/internal/jobs/"+jobID+"/complete",
		map[string]any{"chunks": chunks, "charCount": charCount}, nil)
}

func (c *Client) Fail(ctx context.Context, jobID string, msg string, retryable bool) error {
	return c.do(ctx, http.MethodPost, "/api/internal/jobs/"+jobID+"/fail",
		map[string]any{"error": msg, "retryable": retryable}, nil)
}

func (c *Client) Heartbeat(ctx context.Context, jobID string) error {
	return c.do(ctx, http.MethodPost, "/api/internal/jobs/"+jobID+"/heartbeat",
		map[string]string{"workerId": c.WorkerID}, nil)
}

func truncate(b []byte, n int) string {
	if len(b) <= n {
		return string(b)
	}
	return string(b[:n]) + "…"
}
