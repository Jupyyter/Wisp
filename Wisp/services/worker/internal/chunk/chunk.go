// Package chunk splits extracted text into overlapping, paragraph-aware
// pieces sized for embedding models.
package chunk

import (
	"strings"
	"unicode/utf8"
)

// Segment is a piece of input text with its origin (page number for PDFs).
type Segment struct {
	Text string
	Page int // 0 when unknown
}

// Chunk is one unit stored in the vector database.
type Chunk struct {
	Idx        int    `json:"idx"`
	Content    string `json:"content"`
	TokenCount int    `json:"tokenCount"`
	Meta       Meta   `json:"meta"`
}

type Meta struct {
	Page    int    `json:"page,omitempty"`
	Heading string `json:"heading,omitempty"`
}

// Options controls chunk sizes (in characters, which keeps the worker free of
// tokenizer dependencies; ~4 chars per token is a good estimate for English).
type Options struct {
	MaxChars     int
	OverlapChars int
}

func (o Options) withDefaults() Options {
	if o.MaxChars <= 0 {
		o.MaxChars = 1800
	}
	if o.OverlapChars < 0 || o.OverlapChars >= o.MaxChars/2 {
		o.OverlapChars = o.MaxChars / 8
	}
	return o
}

// Split turns segments into chunks. Paragraph boundaries are respected where
// possible; paragraphs longer than MaxChars are split on sentence boundaries
// and finally hard-split.
func Split(segments []Segment, opts Options) []Chunk {
	opts = opts.withDefaults()

	type para struct {
		text string
		page int
	}
	var paras []para
	for _, seg := range segments {
		for _, p := range splitParagraphs(seg.Text) {
			for _, piece := range splitLong(p, opts.MaxChars) {
				paras = append(paras, para{text: piece, page: seg.Page})
			}
		}
	}

	var chunks []Chunk
	var buf strings.Builder
	bufPage := 0
	flush := func() {
		text := strings.TrimSpace(buf.String())
		if text == "" {
			buf.Reset()
			return
		}
		chunks = append(chunks, Chunk{
			Idx:        len(chunks),
			Content:    text,
			TokenCount: EstimateTokens(text),
			Meta:       Meta{Page: bufPage},
		})
		// Start the next buffer with the tail of this one (overlap).
		tail := overlapTail(text, opts.OverlapChars)
		buf.Reset()
		if tail != "" {
			buf.WriteString(tail)
			buf.WriteString("\n\n")
		}
	}

	// hasNew is false while the buffer holds nothing but the overlap carried
	// over from the previous chunk, so we never emit an overlap-only chunk.
	hasNew := false
	for _, p := range paras {
		if !hasNew {
			bufPage = p.page
		}
		// Start a new chunk when the size limit is reached or when the page
		// changes, so each chunk's page number is exact for citations.
		if hasNew && (buf.Len()+len(p.text)+2 > opts.MaxChars || p.page != bufPage) {
			flush()
			bufPage = p.page
		}
		buf.WriteString(p.text)
		buf.WriteString("\n\n")
		hasNew = true
	}
	if hasNew {
		flush()
	}
	return chunks
}

// EstimateTokens approximates the tokenizer count without a tokenizer.
func EstimateTokens(s string) int {
	n := utf8.RuneCountInString(s)
	return (n + 3) / 4
}

func splitParagraphs(text string) []string {
	text = strings.ReplaceAll(text, "\r\n", "\n")
	var out []string
	for _, p := range strings.Split(text, "\n\n") {
		p = strings.TrimSpace(collapseSpaces(p))
		if p != "" {
			out = append(out, p)
		}
	}
	return out
}

// collapseSpaces turns runs of whitespace (but not paragraph breaks) into one space.
func collapseSpaces(s string) string {
	var b strings.Builder
	space := false
	for _, r := range s {
		if r == ' ' || r == '\t' || r == '\n' || r == '\r' || r == '\f' || r == ' ' {
			if !space {
				b.WriteRune(' ')
				space = true
			}
			continue
		}
		space = false
		b.WriteRune(r)
	}
	return b.String()
}

// splitLong breaks a paragraph that exceeds max into sentence-ish pieces.
func splitLong(p string, max int) []string {
	if len(p) <= max {
		return []string{p}
	}
	var out []string
	var cur strings.Builder
	for _, sentence := range splitSentences(p) {
		if cur.Len() > 0 && cur.Len()+len(sentence)+1 > max {
			out = append(out, strings.TrimSpace(cur.String()))
			cur.Reset()
		}
		if len(sentence) > max {
			// hard split on rune boundaries
			runes := []rune(sentence)
			for len(runes) > 0 {
				n := min(len(runes), max)
				out = append(out, string(runes[:n]))
				runes = runes[n:]
			}
			continue
		}
		cur.WriteString(sentence)
		cur.WriteByte(' ')
	}
	if strings.TrimSpace(cur.String()) != "" {
		out = append(out, strings.TrimSpace(cur.String()))
	}
	return out
}

func splitSentences(s string) []string {
	var out []string
	start := 0
	for i, r := range s {
		if (r == '.' || r == '!' || r == '?') && i+1 < len(s) && s[i+1] == ' ' {
			out = append(out, strings.TrimSpace(s[start:i+1]))
			start = i + 1
		}
	}
	if rest := strings.TrimSpace(s[start:]); rest != "" {
		out = append(out, rest)
	}
	return out
}

func overlapTail(text string, n int) string {
	if n <= 0 || len(text) <= n {
		return ""
	}
	tail := text[len(text)-n:]
	// cut at a word boundary so we do not start mid-word
	if i := strings.IndexByte(tail, ' '); i >= 0 && i < len(tail)-1 {
		tail = tail[i+1:]
	}
	return strings.TrimSpace(tail)
}
