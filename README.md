# Tubeline

A free 12-week guide and dashboard for starting an AI YouTube automation channel: weekly steps, an honest earnings check, costs, and a video board.

**Open it:** https://mttsal12.github.io/tubeline/

Your progress is saved only in your own browser. There are no accounts. See the Privacy page in the app.

Not affiliated with YouTube or Google. Not financial advice.

## Astra chat (for the project's builders)

`tools/astra-chat/` is a small command-line chat with Astra, the Tubeline 3.0 producer, answered by an OpenAI model. It is not part of the site.

```bash
OPENAI_API_KEY=your-key node tools/astra-chat/chat.mjs --from Matthew "What should the first video be?"
```

Astra's role is the text in `tools/astra-chat/astra.md`. Conversations are kept in `tools/astra-chat/transcripts/`, which is not committed. Never commit an API key: this repository is public.
