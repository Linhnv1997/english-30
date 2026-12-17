# AI Engineer knowledge articles (tab "Kỹ thuật AI")

Medium-style technical articles for a Vietnamese engineer preparing for / working in an **AI Engineer** role in English.
Two goals at once: (1) practise reading technical English, (2) learn the knowledge the job needs, explained simply,
with analogies and concrete examples. Every English sentence carries a natural Vietnamese translation (shown on tap).

One JSON array of articles per file (`tools/tech/<name>.json`). Validate with:

    python3 tools/tech/check.py tools/tech/<name>.json

With no arguments the checker validates every `*.json` here and writes `tech.js` for the app.

## Article object

```jsonc
{
  "id": "t07",                       // t + two digits, fixed by the article plan (see PLAN below)
  "track": "nlp",                    // basics | python | nlp | cv | apply | agent | vibe | train | optimize | deploy | infra | aws | github
  "level": 2,                        // 1 = Dễ (intro), 2 = Trung bình, 3 = Khó (deeper / more math or systems)
  "title": "Tokenizers: how LLMs read text",
  "title_vi": "Tokenizer: LLM đọc chữ như thế nào",
  "tldr": ["One or two English sentences summarising the article.", "Bản dịch tiếng Việt."],
  "sections": [                      // 4-7 sections, Medium style: hook intro, concepts, example, pitfalls, wrap-up
    {
      "h": ["Why not just use words?", "Sao không dùng luôn từ?"],
      "blocks": [
        {"t": "p", "s": [["English sentence.", "Câu tiếng Việt."], ["Next sentence.", "Câu tiếp."]]},   // paragraph
        {"t": "list", "s": [["Item one, a full short sentence.", "Ý một."], ["Item two.", "Ý hai."]]}, // bullet list
        {"t": "note", "s": [["Analogy: a tokenizer is like ...", "Ví von: tokenizer giống như ..."]]},   // highlighted tip / analogy / warning box
        {"t": "code", "lang": "python", "code": "from transformers import AutoTokenizer\n...", // runnable-looking, <= 18 lines, comments in English
         "cap": ["What the code shows, one sentence.", "Đoạn code cho thấy gì."]}
      ]
    }
  ],
  "takeaways": [["Key point 1.", "Ý chính 1."], ["...", "..."]],     // 3-5 bullet points
  "terms": [                         // 8-14 key technical terms used in the text (glossary, highlighted in the article)
    {"w": "token", "f": "tokens", "pos": "n", "ipa": "/ˈtoʊkən/",
     "en": "A small piece of text (word, sub-word or character) that a model reads as one unit.",
     "vi": "đơn vị văn bản nhỏ nhất mà model xử lý"}
                                     // w = headword; f = exact form as it appears in some sentence (case-insensitive), default = w.
                                     // Pick terms that appear in p/list/note sentences (not only in code).
  ],
  "questions": [                     // exactly 4 multiple-choice comprehension/knowledge questions about THIS article
    {"q": "Why do LLM APIs charge per token instead of per word?",
     "o": ["...", "...", "...", "..."], "a": 2,       // a = index 0-3; spread answers across A-D within the file
     "vi": "Giải thích ngắn bằng tiếng Việt vì sao đúng / vì sao các lựa chọn khác sai."}
  ],
  "interview": [                     // exactly 2 realistic AI-Engineer interview questions with a model answer (3-5 sentences)
    {"q": ["How would you reduce the cost of an LLM feature?", "Bạn sẽ giảm chi phí ... thế nào?"],
     "a": ["A strong spoken-style answer in English ...", "Bản dịch tiếng Việt ..."]}
  ]
}
```

## Writing rules

- Length: 650-1100 English words in sections (p/list/note sentences; code not counted). Level 3 may go to 1300.
- Style: like a good Medium / engineering blog post. Start with a hook or real problem ("Your model works in a notebook,
  but ..."). Explain the idea in plain words, then an **analogy** (note block), then a **concrete example** with numbers
  (e.g. "a 7B model in FP16 needs about 14 GB just for weights"), then a code/config/command snippet, then common
  pitfalls and how it is used in real AI systems. End with a short wrap-up.
- English level B1-B2: clear, mostly short sentences (aim for ≤ 25 words), active voice, define jargon the first time.
  It must still sound natural and professional — this is reading practice for real engineering docs.
- Technical accuracy matters: correct numbers, correct tool names (PyTorch, Hugging Face Transformers, vLLM, TensorRT,
  ONNX Runtime, Triton, FastAPI, Docker, Kubernetes, GitHub Actions, Kafka...). Prefer well-established facts; no hype.
- Each sentence entry is ONE sentence (or a short heading-like phrase). A `list` item is one sentence.
- Vietnamese: natural, the way Vietnamese engineers actually talk — keep common tech terms in English
  (model, token, deploy, GPU, batch, fine-tune, container, pipeline, latency...) and explain them when first used.
  Not word-by-word. Use proper diacritics.
- Code: real, plausible, short. Plain ASCII diagrams are allowed with "lang": "text".
- Questions test understanding (why/how/what-happens-if), not trivia; the vi explanation names the key idea.
- Interview answers: how a confident candidate would speak — structured (first..., then..., trade-off...), concrete.
- JSON must be valid: escape `"` inside strings as `\"`, newlines in code as `\n`. No trailing commas, no comments.

## PLAN (id · track · level · topic)

basics — Nền tảng ML & Deep Learning
- t01 · basics · 1 · How machine learning works: data, model, loss, gradient descent, train/val/test, overfitting
- t02 · basics · 1 · Neural networks & deep learning: neurons, layers, activation, backpropagation, epochs/batches, why GPUs
- t03 · basics · 2 · Training deep models in practice with PyTorch: training loop, optimizers (SGD/Adam), learning rate, regularisation, mixed precision, checkpoints

nlp — NLP & LLM
- t04 · nlp · 1 · NLP basics: turning text into numbers — classic NLP tasks, bag-of-words, word embeddings, semantic similarity
- t05 · nlp · 2 · Tokenizers: BPE/WordPiece/SentencePiece, vocab size, special tokens, why Vietnamese uses more tokens, cost & context
- t06 · nlp · 2 · The Transformer & attention: Q/K/V, self-attention, multi-head, positional encoding, encoder vs decoder (BERT vs GPT)
- t07 · nlp · 2 · How LLMs work: pre-training (next-token prediction), instruction tuning & RLHF/DPO, context window, sampling (temperature, top-p), hallucination

cv — Computer Vision & VLM
- t08 · cv · 1 · Computer vision tasks & CNNs: images as tensors, convolution, classification / detection / segmentation, transfer learning
- t09 · cv · 2 · Modern vision models: YOLO for real-time detection, Vision Transformer (ViT), metrics (IoU, mAP), data augmentation
- t10 · cv · 2 · Vision-Language Models (VLM): CLIP, vision encoder + projector + LLM (LLaVA, Qwen-VL), image tokens, use cases (OCR, VQA, document AI)

apply — Building LLM applications
- t11 · apply · 1 · Prompt engineering: system prompts, few-shot, chain-of-thought, structured output (JSON), prompt injection
- t12 · apply · 2 · Embeddings, vector databases & RAG: chunking, embedding, vector search (FAISS, pgvector, Qdrant), retrieval + generation, reranking
- t13 · apply · 2 · AI agents & tool calling: function calling, ReAct loop, memory, MCP-style tool servers, guardrails, when NOT to use agents

train — Fine-tuning & evaluation
- t14 · train · 2 · Fine-tuning LLMs: when to fine-tune vs prompt vs RAG, SFT, dataset format, LoRA & QLoRA, Hugging Face PEFT/TRL example
- t15 · train · 3 · Fine-tuning VLMs and vision models: image-text datasets, freezing the vision encoder, LoRA on the LLM part, GPU memory, common mistakes
- t16 · train · 2 · Evaluating AI models: accuracy/precision/recall/F1, BLEU/ROUGE limits, benchmarks, LLM-as-a-judge, offline vs online eval, A/B tests

optimize — Optimization
- t17 · optimize · 2 · Quantization: FP32/FP16/BF16/INT8/INT4, memory math, PTQ vs QAT, GPTQ/AWQ/GGUF/bitsandbytes, accuracy trade-off
- t18 · optimize · 3 · Fast LLM inference: prefill vs decode, KV cache, continuous batching, PagedAttention (vLLM), speculative decoding, ONNX & TensorRT, latency metrics (TTFT, tokens/s)

deploy — Deployment & MLOps
- t19 · deploy · 1 · Deploying an AI model as an API: FastAPI service, model loading, batching, health checks, latency vs throughput, CPU vs GPU
- t20 · deploy · 3 · Deploying LLMs and VLMs in production: vLLM / TGI / Triton, OpenAI-compatible API, GPU sizing, image preprocessing, autoscaling, cost
- t21 · deploy · 2 · MLOps: experiment tracking (MLflow/W&B), model registry, monitoring, data & concept drift, retraining, logging LLM traces

infra — Infrastructure
- t22 · infra · 1 · Docker for AI engineers: image vs container, Dockerfile, layers & caching, CUDA base images, NVIDIA Container Toolkit, docker compose
- t23 · infra · 2 · Kubernetes for ML workloads: pods, deployments, services, GPU scheduling, autoscaling (HPA), Helm, when K8s is overkill
- t24 · infra · 1 · CI/CD: continuous integration vs delivery vs deployment, GitHub Actions pipeline, tests for ML code, building & pushing images, blue-green / canary
- t25 · infra · 2 · Apache Kafka: topics, partitions, producers/consumers, consumer groups, offsets, use in AI systems (streaming inference, event logs, feature pipelines)
- t26 · infra · 3 · System design for an AI product: end-to-end architecture of a document-AI / chatbot service — API gateway, queue, workers, model servers, vector DB, caching, observability

agent — AI agents & frameworks
- t27 · agent · 2 · LangChain: models, prompt templates, LCEL pipes, output parsers, retrievers, tools; when the abstraction helps and when plain SDK code is simpler
- t28 · agent · 3 · LangGraph: agents as state graphs — state, nodes, edges, conditional routing, cycles, checkpointing/memory, human-in-the-loop, multi-agent (supervisor) pattern
- t29 · agent · 2 · Model Context Protocol (MCP): hosts, clients, servers, tools/resources/prompts, stdio vs HTTP transport, building a small MCP server in Python, security
- t30 · agent · 3 · Production agents: evaluation, tracing & observability (LangSmith / OpenTelemetry), cost and latency control, guardrails, retries, failure modes

vibe — AI-assisted coding
- t31 · vibe · 1 · Vibe coding: building software with AI assistants — the loop (describe, generate, run, review), good prompts for code, small steps, tests, risks (security, hidden bugs, licence), when to stop vibing and engineer
- t32 · vibe · 2 · Claude Code for engineers: CLAUDE.md project memory, plan mode, slash commands, subagents, hooks, MCP servers, permissions, a good daily workflow
- t33 · vibe · 2 · Agent Skills: what a skill is (folder with SKILL.md + YAML frontmatter name/description, optional scripts and reference files), progressive disclosure, writing a good skill, examples (code review, deploy, docs), skills vs prompts vs MCP

python — Advanced Python
- t34 · python · 2 · Pythonic code that scales: type hints, dataclasses, Pydantic models & validation, enums, f-strings, comprehensions, mypy
- t35 · python · 3 · Concurrency in Python: GIL, threads vs processes vs asyncio, async/await, asyncio.gather, when each fits (I/O-bound API calls vs CPU-bound preprocessing), concurrent.futures; note free-threaded Python 3.13+ briefly
- t36 · python · 2 · Generators, decorators and context managers: yield & lazy pipelines for big datasets, functools.wraps, retry/timing decorators, with-statements, contextlib
- t37 · python · 1 · Python project tooling: virtual environments, uv / pip / poetry, pyproject.toml, pytest & fixtures, ruff, pre-commit, logging instead of print, project layout

github — Git & GitHub
- t38 · github · 1 · Git & GitHub team workflow: commits, branches, pull requests, code review etiquette, writing good commit messages and PR descriptions, protected branches, issues
- t39 · github · 2 · Advanced Git: merge vs rebase, interactive rebase & squash, resolving conflicts, cherry-pick, stash, reflog to recover lost work, bisect, .gitignore & large files (Git LFS)

aws — AWS cloud
- t40 · aws · 1 · AWS fundamentals: regions & availability zones, IAM (users, roles, policies, least privilege), EC2, S3, VPC basics, shared responsibility, the free tier and billing alerts
- t41 · aws · 2 · Serverless & containers on AWS: Lambda, API Gateway, SQS/SNS, Step Functions, DynamoDB, ECR, ECS/Fargate vs EKS — choosing for an AI API
- t42 · aws · 2 · AI/ML on AWS: Amazon Bedrock (managed foundation models, Knowledge Bases, Agents), SageMaker (training jobs, endpoints), GPU instances (g5/g6, p4d/p5) & Inferentia/Trainium, S3 for datasets, cost tips

## Batch 2 (t43-t58): rewritten from free, high-quality sources

Extra rules for these articles:
- **Vocabulary B1-B2 only** for everyday words. The only harder words allowed are the technical terms, and each one
  is explained in plain words the first time and listed in `terms`. Prefer short common words
  (use "use" not "utilise", "help" not "facilitate", "show" not "demonstrate", "big" not "substantial").
  Sentences ≤ 20 words, one idea per sentence. No idioms, no rare phrasal verbs.
- `"ref": [["Source title — Author/Site", "https://..."], ...]` (1-3 items): the free pages the article is based on.
  The URLs must be real pages you actually opened. Write the article in your own words (no copied sentences);
  the source gives the ideas, our format gives the teaching.
- New tracks: `rag` (Advanced RAG) and `eval` (LLM evals, safety & cost).

- t43 · rag · 2 · Chunking for RAG: fixed-size, recursive, by structure (headings/markdown), semantic chunking, chunk size & overlap trade-offs, keeping metadata
- t44 · rag · 3 · Better retrieval: hybrid search (BM25 + vectors), reciprocal rank fusion, rerankers (cross-encoders), contextual retrieval
- t45 · rag · 2 · Measuring a RAG system: retrieval metrics (recall@k, precision@k, MRR), answer faithfulness & relevance, building a small test set
- t46 · rag · 3 · RAG in production: keeping the index fresh, stale/duplicate documents, query rewriting, access control, when the model should decide to retrieve
- t47 · eval · 2 · Your AI product needs evals: look at your data, error analysis, unit-test-style assertions, levels of evaluation
- t48 · eval · 2 · LLM-as-a-judge done right: binary pass/fail, critiques, aligning the judge with a human expert, judge biases
- t49 · eval · 2 · Prompt injection and guardrails: direct vs indirect injection, the "lethal trifecta", input/output guardrails, least privilege for tools
- t50 · eval · 2 · Making LLM apps cheaper and faster: prompt caching, semantic caching, model routing, streaming, batching, measuring cost per request
- t51 · apply · 2 · Patterns for building LLM systems: evals, RAG, fine-tuning, caching, guardrails, defensive UX, collecting user feedback
- t52 · apply · 1 · What an AI engineer does: the AI engineering stack (application, model, infrastructure), AI engineering vs ML engineering
- t53 · nlp · 2 · How LLMs choose the next word: greedy, sampling, temperature, top-k, top-p, max tokens, stop sequences, repetition penalty
- t54 · nlp · 3 · Mixture of Experts: router, experts, sparse activation, why MoE is fast but memory-hungry, load balancing
- t55 · nlp · 2 · Why LLMs hallucinate and how to reduce it: causes, grounding with RAG, citations, "I don't know", detection
- t56 · train · 3 · From RLHF to reasoning models: reward models, PPO, DPO, GRPO, verifiable rewards, chain of thought
- t57 · agent · 2 · Building effective agents: workflows vs agents, prompt chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer
- t58 · agent · 3 · Context engineering and tools for agents: the context window as a budget, compaction, memory/notes, sub-agents, writing good tools

## Batch 3 (t59-t71): Creative Force Knowledge (track `cf`)

For the Senior AI Engineer role at Creative Force Hanoi (dreem / AI team). Same rules as Batch 2 (B1-B2, `ref`, `added`).
Product facts only from public Creative Force / dreem pages listed in `ref`; example designs are labelled as examples.

- t59 · cf · 1 · Creative Force: the content production platform — Plan/Capture/Post/Deliver, customers, history, where AI fits
- t60 · cf · 2 · dreem: one product photo to a full content kit — on-model, virtual models, digital twins, video, QC, ethics
- t61 · cf · 2 · Product Tagging & Label Recognition — schemas, abstain instead of guess, VLM + structured output, per-attribute eval
- t62 · cf · 2 · The CF MCP server & agentic automation — read-first tools, OAuth, least privilege, building an MCP tool
- t63 · cf · 2 · Building on third-party AI models — vendor choice, fallbacks, data retention, C2PA & EU AI Act
- t64 · cf · 2 · Diffusion models explained for product images
- t65 · cf · 3 · Controlling generation: inpainting, ControlNet, IP-Adapter, keeping the product exactly right
- t66 · cf · 3 · Fine-tuning image models: LoRA & DreamBooth for brands, models and products
- t67 · cf · 2 · Evaluating generated images: FID/CLIP limits, fidelity checks, VLM judge, golden sets
- t68 · cf · 3 · Training a model end to end: data, leakage, tracking, DDP/FSDP, checkpoints
- t69 · cf · 3 · Deploying image generation models: async jobs, GPU workers, optimisation, cost per image
- t70 · cf · 3 · System design: an AI content pipeline for an e-commerce studio
- t71 · cf · 2 · Being a senior AI engineer: from demo to product
