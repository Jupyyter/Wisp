package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLoadDotEnv(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, ".env")
	content := "\xef\xbb\xbf# comment\r\nWISP_T_A=one\r\nexport WISP_T_B=\"two words\"\nWISP_T_C=three # trailing\nWISP_T_D='q#x'\nWISP_T_E=keep\nnot a line\n"
	if err := os.WriteFile(file, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("WISP_T_E", "from-real-env")
	for _, k := range []string{"WISP_T_A", "WISP_T_B", "WISP_T_C", "WISP_T_D"} {
		os.Unsetenv(k)
		t.Cleanup(func() { os.Unsetenv(k) })
	}

	path, n := loadDotEnv(filepath.Join(dir, "missing.env"), file)
	if path == "" || n != 4 {
		t.Fatalf("loadDotEnv = %q, %d; want file path and 4 variables", path, n)
	}
	want := map[string]string{"WISP_T_A": "one", "WISP_T_B": "two words", "WISP_T_C": "three", "WISP_T_D": "q#x", "WISP_T_E": "from-real-env"}
	for k, v := range want {
		if got := os.Getenv(k); got != v {
			t.Errorf("%s = %q, want %q", k, got, v)
		}
	}
}
