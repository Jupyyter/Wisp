// Package extract turns PDFs, web pages and raw text into plain-text segments.
package extract

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"strings"

	"wisp/worker/internal/chunk"
)

// ErrUnprocessable marks inputs that will never succeed (corrupt PDF, scanned
// image-only PDF, unsupported content) so the worker does not retry them.
var ErrUnprocessable = errors.New("unprocessable input")

// PDF extracts text page by page using poppler's `pdftotext`, which is the
// most robust extractor available and ships in every distro. Pages are
// separated by form feeds (\f) in pdftotext's output.
func PDF(ctx context.Context, data []byte) ([]chunk.Segment, error) {
	if _, err := exec.LookPath("pdftotext"); err != nil {
		return nil, fmt.Errorf("pdftotext not found in PATH (install poppler-utils): %w", err)
	}
	tmp, err := os.CreateTemp("", "wisp-*.pdf")
	if err != nil {
		return nil, err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		return nil, err
	}
	tmp.Close()

	// Default (non -layout) mode gives the best paragraph flow for prose;
	// page breaks are emitted as form feeds which we use for page numbers.
	cmd := exec.CommandContext(ctx, "pdftotext", "-enc", "UTF-8", tmp.Name(), "-")
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("%w: pdftotext failed: %s", ErrUnprocessable, strings.TrimSpace(stderr.String()))
	}

	pages := strings.Split(stdout.String(), "\f")
	var segments []chunk.Segment
	total := 0
	for i, p := range pages {
		p = strings.TrimSpace(p)
		if p == "" {
			continue
		}
		total += len(p)
		segments = append(segments, chunk.Segment{Text: p, Page: i + 1})
	}
	if total < 20 {
		return nil, fmt.Errorf("%w: no extractable text (scanned PDF? OCR is not supported yet)", ErrUnprocessable)
	}
	return segments, nil
}

// Text wraps raw pasted text into a single segment.
func Text(content string) ([]chunk.Segment, error) {
	content = strings.TrimSpace(content)
	if len(content) < 20 {
		return nil, fmt.Errorf("%w: text is too short", ErrUnprocessable)
	}
	return []chunk.Segment{{Text: content}}, nil
}
