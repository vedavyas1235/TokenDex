import openRouterModels from './openrouter-models.json';
import type { CodeLanguage, ProviderPreset } from './types';

function pickModel(model: string, fallback: string): string {
  const trimmed = model.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function cleanUrl(baseUrl: string, fallback: string): string {
  return (baseUrl.trim() || fallback).replace(/\/+$/, '');
}

function genericOpenAiCompatibleSnippet(params: {
  baseUrl: string;
  model: string;
  language: CodeLanguage;
  apiKeyPlaceholder?: string;
  defaultUrl: string;
  defaultModel: string;
}): string {
  const baseUrl = cleanUrl(params.baseUrl, params.defaultUrl);
  const model = pickModel(params.model, params.defaultModel);
  const key = params.apiKeyPlaceholder || 'YOUR_API_KEY';

  switch (params.language) {
    case 'python':
      return `import requests

response = requests.post(
    "${baseUrl}/chat/completions",
    headers={
        "Authorization": f"Bearer ${key}",
        "Content-Type": "application/json",
    },
    json={
        "model": "${model}",
        "messages": [{"role": "user", "content": "Hello!"}],
    },
)
print(response.json()["choices"][0]["message"]["content"])`;
    case 'javascript':
    case 'typescript':
      return `const response = await fetch("${baseUrl}/chat/completions", {
  method: "POST",
  headers: {
    "Authorization": "Bearer ${key}",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: "${model}",
    messages: [{ role: "user", content: "Hello!" }],
  }),
});

const data = await response.json();
console.log(data.choices[0].message.content);`;
    case 'bash':
    case 'http':
      return `curl -X POST "${baseUrl}/chat/completions" \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello!"}]
  }'`;
    case 'json':
      return `{
  "baseUrl": "${baseUrl}",
  "apiKey": "${key}",
  "model": "${model}"
}`;
  }
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    defaultBaseUrl: 'https://api.openai.com/v1',
    suggestedModels: [
      'gpt-6.2-sol',
      'gpt-6.2-astra',
      'gpt-6.1-terra',
      'gpt-6-luna',
      'gpt-oss-120b',
      'gpt-oss-20b',
    ],
    accentColor: '#10b981',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(p.baseUrl, 'https://api.openai.com/v1');
      const model = pickModel(p.model, 'gpt-6.2-sol');
      const key = p.apiKeyPlaceholder || 'YOUR_OPENAI_API_KEY';

      switch (p.language) {
        case 'python':
          return `# pip install openai
from openai import OpenAI

client = OpenAI(
    api_key="${key}",
    base_url="${baseUrl}",
)

response = client.responses.create(
    model="${model}",
    input="Hello! Give me a quick test reply.",
)
print(response.output_text)`;
        case 'javascript':
        case 'typescript':
          return `// npm install openai
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: "${key}",
  baseURL: "${baseUrl}",
});

const response = await client.responses.create({
  model: "${model}",
  input: "Hello! Give me a quick test reply.",
});

console.log(response.output_text);`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/responses" \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "input": "Hello! Give me a quick test reply."
  }'`;
        case 'json':
          return `{\n  "provider": "openai",\n  "baseUrl": "${baseUrl}",\n  "apiKey": "${key}",\n  "model": "${model}"\n}`;
      }
    },
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    suggestedModels: [
      'gemini-4-hydrogen',
      'gemini-4-neon',
      'gemini-4-argon',
      'gemini-4-carbon',
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-3.5-flash-lite',
      'gemini-embedding-2',
    ],
    accentColor: '#3b82f6',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(
        p.baseUrl,
        'https://generativelanguage.googleapis.com/v1beta'
      );
      const model = pickModel(p.model, 'gemini-4-hydrogen');
      const key = p.apiKeyPlaceholder || 'YOUR_GEMINI_API_KEY';

      switch (p.language) {
        case 'python':
          return `# pip install google-genai
from google import genai

client = genai.Client(api_key="${key}")

response = client.models.generate_content(
    model="${model}",
    contents="Hello! Give me a quick test reply.",
)
print(response.text)`;
        case 'javascript':
        case 'typescript':
          return `// npm install @google/genai
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: "${key}" });

const response = await ai.models.generateContent({
  model: "${model}",
  contents: "Hello! Give me a quick test reply.",
});

console.log(response.text);`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/models/${model}:generateContent" \\
  -H "x-goog-api-key: ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "contents": [{"parts": [{"text": "Hello! Give me a quick test reply."}]}]
  }'`;
        case 'json':
          return `{\n  "provider": "google-gemini",\n  "baseUrl": "${baseUrl}",\n  "apiKey": "${key}",\n  "model": "${model}"\n}`;
      }
    },
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    suggestedModels: [
      'claude-sonnet-5-5',
      'claude-opus-5-5',
      'claude-haiku-5-5',
      'claude-fable-5-2',
    ],
    accentColor: '#f59e0b',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(p.baseUrl, 'https://api.anthropic.com/v1');
      const sdkBase = baseUrl.replace(/\/v1$/, '');
      const model = pickModel(p.model, 'claude-sonnet-5-5');
      const key = p.apiKeyPlaceholder || 'YOUR_ANTHROPIC_API_KEY';

      switch (p.language) {
        case 'python':
          return `# pip install anthropic
import anthropic

client = anthropic.Anthropic(
    api_key="${key}",
    base_url="${sdkBase}",
)

message = client.messages.create(
    model="${model}",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello, Claude!"}],
)
print(message.content[0].text)`;
        case 'javascript':
        case 'typescript':
          return `// npm install @anthropic-ai/sdk
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  apiKey: "${key}",
  baseURL: "${sdkBase}",
});

const message = await client.messages.create({
  model: "${model}",
  max_tokens: 1024,
  messages: [{ role: "user", content: "Hello, Claude!" }],
});

const text = message.content.find((b) => b.type === "text");
console.log(text?.text);`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/messages" \\
  -H "x-api-key: ${key}" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "content-type: application/json" \\
  -d '{
    "model": "${model}",
    "max_tokens": 1024,
    "messages": [{"role": "user", "content": "Hello, Claude!"}]
  }'`;
        case 'json':
          return `{\n  "provider": "anthropic",\n  "baseUrl": "${baseUrl}",\n  "apiKey": "${key}",\n  "model": "${model}"\n}`;
      }
    },
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    suggestedModels: openRouterModels as string[],
    accentColor: '#8b5cf6',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(p.baseUrl, 'https://openrouter.ai/api/v1');
      const model = pickModel(p.model, 'openrouter/free');
      const key = p.apiKeyPlaceholder || 'YOUR_OPENROUTER_API_KEY';

      switch (p.language) {
        case 'python':
          return `# pip install openrouter
from openrouter import OpenRouter

with OpenRouter(api_key="${key}") as open_router:
    res = open_router.chat.send(
        model="${model}",
        messages=[
            {"role": "user", "content": "Hello from OpenRouter!"},
        ],
        stream=False,
    )
    print(res.choices[0].message.content)`;
        case 'javascript':
        case 'typescript':
          return `// npm install @openrouter/sdk
import { OpenRouter } from "@openrouter/sdk";

const openRouter = new OpenRouter({
  apiKey: "${key}",
});

const result = await openRouter.chat.send({
  chatRequest: {
    model: "${model}",
    messages: [{ role: "user", content: "Hello from OpenRouter!" }],
    stream: false,
  },
});

console.log(result.choices[0]?.message?.content);`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/chat/completions" \\
  -H "Authorization: Bearer ${key}" \\
  -H "HTTP-Referer: https://your-app.local" \\
  -H "X-Title: Token Dex App" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello from OpenRouter!"}]
  }'`;
        case 'json':
          return `{\n  "provider": "openrouter",\n  "baseUrl": "${baseUrl}",\n  "apiKey": "${key}",\n  "model": "${model}"\n}`;
      }
    },
  },
  {
    id: 'groq',
    name: 'Groq',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    suggestedModels: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'qwen/qwen3.8-27b',
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'meta-llama/llama-prompt-guard-2-86m',
      'meta-llama/llama-prompt-guard-2-22m',
      'whisper-large-v3-turbo',
      'whisper-large-v3',
    ],
    accentColor: '#f97316',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(p.baseUrl, 'https://api.groq.com/openai/v1');
      const sdkBase = baseUrl.replace(/\/openai\/v1$/, '');
      const model = pickModel(p.model, 'llama-3.3-70b-versatile');
      const key = p.apiKeyPlaceholder || 'YOUR_GROQ_API_KEY';

      switch (p.language) {
        case 'python':
          return `# pip install groq
from groq import Groq

client = Groq(
    api_key="${key}",
    base_url="${sdkBase}",
)

chat_completion = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "Hello from Groq!"}],
)
print(chat_completion.choices[0].message.content)`;
        case 'javascript':
        case 'typescript':
          return `// npm install groq-sdk
import Groq from "groq-sdk";

const client = new Groq({
  apiKey: "${key}",
  baseURL: "${sdkBase}",
});

const chatCompletion = await client.chat.completions.create({
  model: "${model}",
  messages: [{ role: "user", content: "Hello from Groq!" }],
});

console.log(chatCompletion.choices[0]?.message?.content);`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/chat/completions" \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello from Groq!"}]
  }'`;
        case 'json':
          return `{\n  "provider": "groq",\n  "baseUrl": "${baseUrl}",\n  "apiKey": "${key}",\n  "model": "${model}"\n}`;
      }
    },
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    defaultBaseUrl: 'https://api.deepseek.com',
    suggestedModels: ['deepseek-flash', 'deepseek-v4-pro'],
    accentColor: '#06b6d4',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(p.baseUrl, 'https://api.deepseek.com');
      const model = pickModel(p.model, 'deepseek-flash');
      const key = p.apiKeyPlaceholder || 'YOUR_DEEPSEEK_API_KEY';

      switch (p.language) {
        case 'python':
          return `# pip install requests
import requests

response = requests.post(
    "${baseUrl}/chat/completions",
    headers={
        "Authorization": "Bearer ${key}",
        "Content-Type": "application/json",
    },
    json={
        "model": "${model}",
        "messages": [
            {"role": "system", "content": "You are a helpful assistant."},
            {"role": "user", "content": "Hello, DeepSeek!"},
        ],
        "stream": False,
    },
)
print(response.json()["choices"][0]["message"]["content"])`;
        case 'javascript':
        case 'typescript':
          return `const response = await fetch("${baseUrl}/chat/completions", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": "Bearer ${key}",
  },
  body: JSON.stringify({
    model: "${model}",
    messages: [
      { role: "system", content: "You are a helpful assistant." },
      { role: "user", content: "Hello, DeepSeek!" },
    ],
    stream: false,
  }),
});

const data = await response.json();
console.log(data.choices[0].message.content);`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/chat/completions" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${key}" \\
  -d '{
    "model": "${model}",
    "messages": [
      {"role": "system", "content": "You are a helpful assistant."},
      {"role": "user", "content": "Hello, DeepSeek!"}
    ],
    "stream": false
  }'`;
        case 'json':
          return `{\n  "provider": "deepseek",\n  "baseUrl": "${baseUrl}",\n  "apiKey": "${key}",\n  "model": "${model}"\n}`;
      }
    },
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    defaultBaseUrl: 'https://api.mistral.ai/v1',
    suggestedModels: [
      'mistral-small-latest',
      'mistral-large-latest',
      'codestral-latest',
      'ministral-3b-latest',
      'voxtral-mini-latest',
    ],
    accentColor: '#ec4899',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(p.baseUrl, 'https://api.mistral.ai/v1');
      const serverUrl = baseUrl.replace(/\/v1$/, '');
      const model = pickModel(p.model, 'mistral-small-latest');
      const key = p.apiKeyPlaceholder || 'YOUR_MISTRAL_API_KEY';

      switch (p.language) {
        case 'python':
          return `# pip install mistralai
from mistralai import Mistral

client = Mistral(
    api_key="${key}",
    server_url="${serverUrl}",
)

chat_response = client.chat.complete(
    model="${model}",
    messages=[{"role": "user", "content": "Hello, Mistral!"}],
)
print(chat_response.choices[0].message.content)`;
        case 'javascript':
        case 'typescript':
          return `// npm install @mistralai/mistralai
import { Mistral } from "@mistralai/mistralai";

const client = new Mistral({
  apiKey: "${key}",
  serverURL: "${serverUrl}",
});

const chatResponse = await client.chat.complete({
  model: "${model}",
  messages: [{ role: "user", content: "Hello, Mistral!" }],
});

console.log(chatResponse.choices[0].message.content);`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/chat/completions" \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello, Mistral!"}]
  }'`;
        case 'json':
          return `{\n  "provider": "mistral",\n  "baseUrl": "${baseUrl}",\n  "apiKey": "${key}",\n  "model": "${model}"\n}`;
      }
    },
  },
  {
    id: 'together',
    name: 'Together AI',
    defaultBaseUrl: 'https://api.together.xyz/v1',
    suggestedModels: [
      'deepseek-ai/DeepSeek-V4.1-Flash',
      'deepseek-ai/DeepSeek-V4.1-Flash-1017',
      'Qwen/Qwen4-Max',
      'Qwen/Qwen3.7-Max',
      'Qwen/Qwen3.6-Plus',
      'Qwen/Qwen3.5-9B',
      'meta-llama/Llama-3.3-70B-Instruct',
      'meta-llama/Llama-3.1-8B-Instruct',
      'meta-llama/Llama-3.2-3B-Instruct',
    ],
    accentColor: '#6366f1',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(p.baseUrl, 'https://api.together.xyz/v1');
      const model = pickModel(p.model, 'deepseek-ai/DeepSeek-V4.1-Flash');
      const key = p.apiKeyPlaceholder || 'YOUR_TOGETHER_API_KEY';

      switch (p.language) {
        case 'python':
          return `# pip install together
from together import Together

client = Together(
    api_key="${key}",
    base_url="${baseUrl}",
)

response = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "Hello from Together AI!"}],
)
print(response.choices[0].message.content)`;
        case 'javascript':
        case 'typescript':
          return `// npm install together-ai
import Together from "together-ai";

const client = new Together({
  apiKey: "${key}",
  baseURL: "${baseUrl}",
});

const chatCompletion = await client.chat.completions.create({
  model: "${model}",
  messages: [{ role: "user", content: "Hello from Together AI!" }],
});

console.log(chatCompletion.choices[0].message.content);`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/chat/completions" \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello from Together AI!"}]
  }'`;
        case 'json':
          return `{\n  "provider": "together",\n  "baseUrl": "${baseUrl}",\n  "apiKey": "${key}",\n  "model": "${model}"\n}`;
      }
    },
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    defaultBaseUrl: 'https://router.huggingface.co/v1',
    suggestedModels: [
      'deepseek-ai/DeepSeek-R1',
      'meta-llama/Llama-3.3-70B-Instruct',
      'meta-llama/Llama-3.1-8B-Instruct',
      'Qwen/Qwen3.5-9B',
    ],
    accentColor: '#eab308',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(
        p.baseUrl,
        'https://router.huggingface.co/v1'
      );
      const model = pickModel(p.model, 'deepseek-ai/DeepSeek-R1');
      const key = p.apiKeyPlaceholder || 'YOUR_HF_API_KEY';

      switch (p.language) {
        case 'python':
          return `# pip install huggingface_hub
from huggingface_hub import InferenceClient

client = InferenceClient(api_key="${key}")

response = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "Hello from Hugging Face!"}],
    max_tokens=256,
)
print(response.choices[0].message.content)`;
        case 'javascript':
        case 'typescript':
          return `// npm install @huggingface/inference
import { InferenceClient } from "@huggingface/inference";

const hf = new InferenceClient("${key}");

const chatCompletion = await hf.chatCompletion({
  model: "${model}",
  messages: [{ role: "user", content: "Hello from Hugging Face!" }],
  max_tokens: 256,
});

console.log(chatCompletion.choices[0].message.content);`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/chat/completions" \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello from Hugging Face!"}]
  }'`;
        case 'json':
          return `{\n  "provider": "huggingface",\n  "baseUrl": "${baseUrl}",\n  "apiKey": "${key}",\n  "model": "${model}"\n}`;
      }
    },
  },
  {
    id: 'xai',
    name: 'xAI (Grok)',
    defaultBaseUrl: 'https://api.x.ai/v1',
    suggestedModels: [
      'grok-4.7',
      'grok-4',
      'grok-4-latest',
      'grok-4.6',
      'grok-4.5',
      'grok-4.3',
      'grok-code-fast',
      'grok-3-mini-latest',
      'grok-imagine-image',
    ],
    accentColor: '#94a3b8',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(p.baseUrl, 'https://api.x.ai/v1');
      const model = pickModel(p.model, 'grok-4.7');
      const key = p.apiKeyPlaceholder || 'YOUR_XAI_API_KEY';

      switch (p.language) {
        case 'python':
          return `# pip install xai-sdk
from xai_sdk import Client
from xai_sdk.chat import user

client = Client(api_key="${key}")

chat = client.chat.create(model="${model}")
chat.append(user("Hello, Grok!"))

response = chat.sample()
print(response.content)`;
        case 'javascript':
        case 'typescript':
          return `// npm install @xai-official/sdk
import { SpaceXSI } from "@xai-official/sdk";

const client = new SpaceXSI({ apiKey: "${key}" });

const response = await client.responses.create({
  model: "${model}",
  input: "Hello, Grok!",
});

console.log(response.toText());`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/responses" \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "input": "Hello, Grok!"
  }'`;
        case 'json':
          return `{\n  "provider": "xai",\n  "baseUrl": "${baseUrl}",\n  "apiKey": "${key}",\n  "model": "${model}"\n}`;
      }
    },
  },
  {
    id: 'ollama',
    name: 'Ollama (Local)',
    defaultBaseUrl: 'http://localhost:11434',
    suggestedModels: [
      'qwen3.5:4b',
      'qwen3.5:9b',
      'qwen3.8:27b',
      'qwen3-coder:30b',
      'gemma4:e4b',
      'gemma4:12b',
      'gemma4:31b',
      'deepseek-r1:8b',
      'llama3.1:8b',
    ],
    accentColor: '#22c55e',
    defaultLanguage: 'python',
    buildSnippet: (p) => {
      const baseUrl = cleanUrl(p.baseUrl, 'http://localhost:11434').replace(
        /\/v1$/,
        ''
      );
      const model = pickModel(p.model, 'qwen3.5:4b');

      switch (p.language) {
        case 'python':
          return `# pip install ollama
from ollama import Client

client = Client(host="${baseUrl}")

response = client.chat(
    model="${model}",
    messages=[{"role": "user", "content": "Hello, local Ollama!"}],
)
print(response["message"]["content"])`;
        case 'javascript':
        case 'typescript':
          return `// npm install ollama
import { Ollama } from "ollama";

const client = new Ollama({ host: "${baseUrl}" });

const response = await client.chat({
  model: "${model}",
  messages: [{ role: "user", content: "Hello, local Ollama!" }],
});

console.log(response.message.content);`;
        case 'bash':
        case 'http':
          return `curl -X POST "${baseUrl}/api/chat" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "stream": false,
    "messages": [{"role": "user", "content": "Hello, local Ollama!"}]
  }'`;
        case 'json':
          return `{\n  "provider": "ollama",\n  "host": "${baseUrl}",\n  "model": "${model}"\n}`;
      }
    },
  },
];

export function findProviderPreset(providerName: string): ProviderPreset | undefined {
  const normalized = providerName.trim().toLowerCase();
  return PROVIDER_PRESETS.find(
    (p) => p.id === normalized || p.name.toLowerCase() === normalized
  );
}

export function generateSnippetForEntry(params: {
  provider: string;
  baseUrl: string;
  models: string[];
  language: CodeLanguage;
  apiKeyPlaceholder?: string;
}): string {
  const preset = findProviderPreset(params.provider);
  const primaryModel = params.models[0] || '';
  if (preset) {
    return preset.buildSnippet({
      baseUrl: params.baseUrl,
      model: primaryModel,
      language: params.language,
      apiKeyPlaceholder: params.apiKeyPlaceholder,
    });
  }
  return genericOpenAiCompatibleSnippet({
    baseUrl: params.baseUrl,
    model: primaryModel,
    language: params.language,
    apiKeyPlaceholder: params.apiKeyPlaceholder,
    defaultUrl: 'https://api.example.com/v1',
    defaultModel: 'model-name',
  });
}
