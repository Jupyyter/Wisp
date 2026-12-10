export function embedSnippet(appUrl: string, publicKey: string) {
  return `<script src="${appUrl}/widget.js" data-bot-key="${publicKey}" async></script>`;
}
