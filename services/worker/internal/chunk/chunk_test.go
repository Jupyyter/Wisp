package chunk

import (
	"strings"
	"testing"
)

func TestSplitRespectsMaxAndOverlap(t *testing.T) {
	var sb strings.Builder
	for i := 0; i < 40; i++ {
		sb.WriteString("Paragraph number ")
		sb.WriteString(strings.Repeat("x", 60))
		sb.WriteString(". It has two sentences.\n\n")
	}
	chunks := Split([]Segment{{Text: sb.String(), Page: 3}}, Options{MaxChars: 600, OverlapChars: 100})
	if len(chunks) < 4 {
		t.Fatalf("expected several chunks, got %d", len(chunks))
	}
	for i, c := range chunks {
		if len(c.Content) > 600+100 {
			t.Errorf("chunk %d is %d chars, exceeds max+overlap", i, len(c.Content))
		}
		if c.Idx != i {
			t.Errorf("chunk %d has idx %d", i, c.Idx)
		}
		if c.Meta.Page != 3 {
			t.Errorf("chunk %d lost page number: %+v", i, c.Meta)
		}
		if c.TokenCount == 0 {
			t.Errorf("chunk %d has no token estimate", i)
		}
	}
	// Overlap: the start of chunk 2 should appear in chunk 1.
	head := chunks[1].Content[:40]
	if !strings.Contains(chunks[0].Content, head) {
		t.Errorf("expected overlap between chunk 0 and 1; chunk1 starts with %q", head)
	}
}

func TestSplitHandlesOversizedParagraph(t *testing.T) {
	long := strings.Repeat("word ", 1000) // 5000 chars, no sentence breaks
	chunks := Split([]Segment{{Text: long}}, Options{MaxChars: 500, OverlapChars: 50})
	if len(chunks) < 10 {
		t.Fatalf("expected hard-split chunks, got %d", len(chunks))
	}
	for i, c := range chunks {
		if len(c.Content) > 560 {
			t.Errorf("chunk %d too long: %d", i, len(c.Content))
		}
	}
}

func TestSplitEmpty(t *testing.T) {
	if got := Split([]Segment{{Text: "   \n\n  "}}, Options{}); len(got) != 0 {
		t.Errorf("expected no chunks, got %d", len(got))
	}
}

func TestSplitKeepsShortTextWhole(t *testing.T) {
	got := Split([]Segment{{Text: "Hello.\n\nWorld."}}, Options{MaxChars: 1800, OverlapChars: 200})
	if len(got) != 1 || got[0].Content != "Hello.\n\nWorld." {
		t.Errorf("unexpected: %+v", got)
	}
}
