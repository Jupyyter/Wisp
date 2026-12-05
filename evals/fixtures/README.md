# Eval fixtures

Add both files to the workspace you evaluate against in one go:
**Knowledge base → Add sources → Files**, select `acme-policies.pdf` and `shipping-faq.txt`, upload.

Then run `node evals/run.mjs --url http://localhost:3000 --key <your bot key>` (the key is the `wsp_pk_…` value in Settings → Website widget).
