// Package embed turns text into vectors. Two implementations exist: the
// OpenAI embeddings API and a deterministic hashing-trick mock that needs no
// network at all (used for local development, CI and demos).
package embed

import (
	"context"
	"fmt"
	"hash/fnv"
	"math"
	"strings"
	"unicode"
)

// Embedder converts a batch of texts into vectors of a fixed dimension.
type Embedder interface {
	Embed(ctx context.Context, texts []string) ([][]float32, error)
	Dimensions() int
}

// Config mirrors the `embedding` object the app sends with every job, so the
// worker always produces vectors compatible with what the app will query with.
type Config struct {
	Provider   string `json:"provider"`
	Model      string `json:"model"`
	Dimensions int    `json:"dimensions"`
}

// New builds an Embedder from a job's embedding config.
func New(cfg Config, openAIKey string) (Embedder, error) {
	if cfg.Dimensions <= 0 {
		return nil, fmt.Errorf("embedding dimensions must be > 0, got %d", cfg.Dimensions)
	}
	switch cfg.Provider {
	case "mock":
		return &Mock{Dims: cfg.Dimensions}, nil
	case "openai":
		if openAIKey == "" {
			return nil, fmt.Errorf("job requires openai embeddings but OPENAI_API_KEY is not set")
		}
		return NewOpenAI(openAIKey, cfg.Model, cfg.Dimensions), nil
	default:
		return nil, fmt.Errorf("unknown embedding provider %q", cfg.Provider)
	}
}

// Mock is the hashing-trick embedder. It MUST stay in sync with
// web/src/lib/ai/mock-embedding.ts:
//
//   - lowercase, split into runs of letters/digits, drop tokens shorter than 2 and stopwords
//   - every token and every adjacent pair ("a b") is hashed with FNV-1a 64
//   - bucket = hash % dims, sign = top bit of the hash
//   - L2-normalise; an all-zero vector becomes e1
type Mock struct {
	Dims int
}

func (m *Mock) Dimensions() int { return m.Dims }

func (m *Mock) Embed(_ context.Context, texts []string) ([][]float32, error) {
	out := make([][]float32, len(texts))
	for i, t := range texts {
		out[i] = MockVector(t, m.Dims)
	}
	return out, nil
}

// stopwords mirrors STOPWORDS in web/src/lib/ai/mock-embedding.ts.
var stopwords = map[string]bool{}

func init() {
	for _, w := range []string{"the", "a", "an", "and", "or", "of", "to", "in", "on", "at", "for", "is", "are", "was", "were", "be", "been", "it", "its", "this", "that", "these", "those", "i", "my", "me", "we", "our", "you", "your", "he", "she", "they", "them", "their", "do", "does", "did", "can", "could", "how", "what", "when", "where", "which", "who", "why", "with", "from", "by", "as", "if", "not", "no", "so", "than", "then", "there", "about", "into", "have", "has", "had", "will", "would", "should", "get", "any", "all", "up", "out", "just", "please", "want", "need", "like", "also", "very", "more"} {
		stopwords[w] = true
	}
}

// Tokenize splits text the same way the TypeScript implementation does.
func Tokenize(text string) []string {
	var tokens []string
	var cur strings.Builder
	flush := func() {
		if cur.Len() == 0 {
			return
		}
		tok := cur.String()
		cur.Reset()
		if len([]rune(tok)) >= 2 && !stopwords[tok] {
			tokens = append(tokens, tok)
		}
	}
	for _, r := range strings.ToLower(text) {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			cur.WriteRune(r)
		} else {
			flush()
		}
	}
	flush()
	return tokens
}

// MockVector computes the deterministic vector for one text.
func MockVector(text string, dims int) []float32 {
	vec := make([]float32, dims)
	add := func(feature string) {
		h := fnv.New64a()
		_, _ = h.Write([]byte(feature))
		sum := h.Sum64()
		idx := int(sum % uint64(dims))
		if (sum>>63)&1 == 1 {
			vec[idx] -= 1
		} else {
			vec[idx] += 1
		}
	}
	tokens := Tokenize(text)
	for i, tok := range tokens {
		add(tok)
		if i+1 < len(tokens) {
			add(tok + " " + tokens[i+1])
		}
	}
	var norm float64
	for _, v := range vec {
		norm += float64(v) * float64(v)
	}
	norm = math.Sqrt(norm)
	if norm == 0 {
		vec[0] = 1
		return vec
	}
	for i := range vec {
		vec[i] = float32(float64(vec[i]) / norm)
	}
	return vec
}
