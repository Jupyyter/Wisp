# Eval fixtures

Add both files to the chatbot you evaluate in one go:
**Knowledge base → Add sources → Files**, select `acme-policies.pdf` and `shipping-faq.txt`, upload.

Then run `node evals/run.mjs --url http://localhost:3000 --key <its public key>` (the `wsp_pk_…` value on its Widget page).
