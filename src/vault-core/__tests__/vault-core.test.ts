import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  PROVIDER_PRESETS,
  VaultService,
  generateSnippetForEntry,
  type ApiKeyEntryInput,
  type SecretProtector,
} from '../index';

function createTestProtector(): SecretProtector {
  const xorMask = 0x5a;
  return {
    kind: 'test-xor',
    async protect(plaintext: Buffer): Promise<Buffer> {
      return Buffer.from(plaintext.map((b) => b ^ xorMask));
    },
    async unprotect(ciphertext: Buffer): Promise<Buffer> {
      return Buffer.from(ciphertext.map((b) => b ^ xorMask));
    },
  };
}

function sampleInput(overrides: Partial<ApiKeyEntryInput> = {}): ApiKeyEntryInput {
  return {
    title: 'OpenRouter Free Tier',
    provider: 'OpenRouter',
    account: 'Default',
    apiKey: 'sk-or-v1-test-secret-12345',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyType: 'free',
    budget: '$0.00',
    expirationDate: '2027-06-30',
    models: ['meta-llama/llama-3.3-70b-instruct:free', 'google/gemma-3-27b-it:free'],
    additionalInfo: 'Used for weekend hackathon prototypes.',
    codeLanguage: 'python',
    codeSnippet: 'print("hello")',
    ...overrides,
  };
}

describe('VaultService & Vault Core', () => {
  let tmpDir: string;
  let vaultPath: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tokendex-test-'));
    vaultPath = path.join(tmpDir, 'vault.tdex');
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('initializes with password protection OFF by default and supports CRUD', async () => {
    const service = new VaultService({ vaultPath, protector: createTestProtector() });
    const status = await service.initialize();

    expect(status.initialized).toBe(true);
    expect(status.passwordEnabled).toBe(false);
    expect(status.locked).toBe(false);
    expect(status.entryCount).toBe(0);

    const created = await service.createEntry(sampleInput());
    expect(created.id).toBeTruthy();
    expect(created.title).toBe('OpenRouter Free Tier');
    expect(created.keyType).toBe('free');
    expect(created.budget).toBe('$0.00');
    expect(created.models).toHaveLength(2);

    // Verify encrypted on disk (API key plaintext should NOT appear in vault file)
    const rawDisk = await fs.readFile(vaultPath, 'utf8');
    expect(rawDisk).not.toContain('sk-or-v1-test-secret-12345');
    expect(rawDisk).toContain('TOKENDEX_VAULT_V1');

    // Re-open in fresh VaultService instance without password
    const service2 = new VaultService({ vaultPath, protector: createTestProtector() });
    const status2 = await service2.initialize();
    expect(status2.locked).toBe(false);
    expect(status2.entryCount).toBe(1);

    const fetched = service2.getEntry(created.id);
    expect(fetched?.apiKey).toBe('sk-or-v1-test-secret-12345');

    // Update
    const updated = await service2.updateEntry(created.id, sampleInput({
      title: 'OpenRouter Updated',
      keyType: 'paid',
      budget: '$20.00',
    }));
    expect(updated.title).toBe('OpenRouter Updated');
    expect(updated.keyType).toBe('paid');
    expect(updated.budget).toBe('$20.00');

    // Delete
    await service2.deleteEntry(created.id);
    expect(service2.listEntries()).toHaveLength(0);
  });

  it('supports enabling, locking, unlocking, changing, and disabling password protection', async () => {
    const service = new VaultService({ vaultPath, protector: createTestProtector() });
    await service.initialize();
    const created = await service.createEntry(sampleInput());

    // Enable password protection
    const enabledStatus = await service.enablePasswordProtection('correct-horse-battery');
    expect(enabledStatus.passwordEnabled).toBe(true);
    expect(enabledStatus.locked).toBe(false);

    // Edit while unlocked in password mode
    await service.updateEntry(created.id, sampleInput({ title: 'Edited Under Password' }));

    // Lock vault
    const lockedStatus = service.lock();
    expect(lockedStatus.locked).toBe(true);
    expect(() => service.listEntries()).toThrow(/locked/i);

    // Re-open in fresh instance -> starts locked
    const service2 = new VaultService({ vaultPath, protector: createTestProtector() });
    const init2 = await service2.initialize();
    expect(init2.passwordEnabled).toBe(true);
    expect(init2.locked).toBe(true);

    // Wrong password fails
    await expect(service2.unlock('wrong-pass')).rejects.toThrow(/Incorrect master password/i);

    // Correct password unlocks
    const unlocked = await service2.unlock('correct-horse-battery');
    expect(unlocked.locked).toBe(false);
    expect(service2.getEntry(created.id)?.title).toBe('Edited Under Password');

    // Change password
    await service2.changePassword('correct-horse-battery', 'new-secret-pass');
    service2.lock();
    await expect(service2.unlock('correct-horse-battery')).rejects.toThrow();
    await service2.unlock('new-secret-pass');

    // Disable password protection
    const disabled = await service2.disablePasswordProtection('new-secret-pass');
    expect(disabled.passwordEnabled).toBe(false);
    expect(disabled.locked).toBe(false);

    // Fresh instance opens directly unlocked
    const service3 = new VaultService({ vaultPath, protector: createTestProtector() });
    const init3 = await service3.initialize();
    expect(init3.passwordEnabled).toBe(false);
    expect(init3.locked).toBe(false);
    expect(service3.listEntries()).toHaveLength(1);
  });

  it('exports and restores encrypted backups (merge and replace)', async () => {
    const service = new VaultService({ vaultPath, protector: createTestProtector() });
    await service.initialize();
    const e1 = await service.createEntry(sampleInput({ title: 'Key One' }));
    await service.createEntry(sampleInput({ title: 'Key Two', provider: 'OpenAI' }));

    const backupContent = await service.exportBackup('backup-pass-99');
    expect(backupContent).toContain('TOKENDEX_BACKUP_V1');
    expect(backupContent).not.toContain('sk-or-v1-test-secret-12345');

    // Wrong backup password fails
    await expect(
      service.previewBackup(backupContent, 'wrong-backup-pass')
    ).rejects.toThrow(/Incorrect backup password/i);

    // Preview works
    const preview = await service.previewBackup(backupContent, 'backup-pass-99');
    expect(preview.entryCount).toBe(2);

    // Delete all, create a third local entry, then merge backup
    await service.deleteEntry(e1.id);
    const e3 = await service.createEntry(sampleInput({ title: 'Local Only Key' }));

    const mergeResult = await service.importBackup(backupContent, 'backup-pass-99', 'merge');
    expect(mergeResult.addedCount).toBe(1);
    expect(mergeResult.totalCount).toBe(3);
    expect(service.getEntry(e3.id)).toBeDefined();

    // Replace mode restores exact backup set
    const replaceResult = await service.importBackup(backupContent, 'backup-pass-99', 'replace');
    expect(replaceResult.totalCount).toBe(2);
    expect(service.getEntry(e3.id)).toBeUndefined();
  });

  it('generates distinct, provider-specific official SDK snippets for every preset', () => {
    const openAiPy = generateSnippetForEntry({
      provider: 'OpenAI',
      baseUrl: 'https://api.openai.com/v1',
      models: ['gpt-4.1-mini'],
      language: 'python',
    });
    expect(openAiPy).toContain('from openai import OpenAI');
    expect(openAiPy).toContain('client.responses.create');

    const openRouterPy = generateSnippetForEntry({
      provider: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      models: ['meta-llama/llama-3.3-70b-instruct:free'],
      language: 'python',
    });
    expect(openRouterPy).toContain('from openrouter import OpenRouter');
    expect(openRouterPy).not.toContain('from openai import OpenAI');

    const openRouterJs = generateSnippetForEntry({
      provider: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      models: ['meta-llama/llama-3.3-70b-instruct:free'],
      language: 'typescript',
    });
    expect(openRouterJs).toContain('@openrouter/sdk');

    const groqPy = generateSnippetForEntry({
      provider: 'Groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      models: ['llama-3.3-70b-versatile'],
      language: 'python',
    });
    expect(groqPy).toContain('from groq import Groq');

    const mistralPy = generateSnippetForEntry({
      provider: 'Mistral AI',
      baseUrl: 'https://api.mistral.ai/v1',
      models: ['mistral-small-latest'],
      language: 'python',
    });
    expect(mistralPy).toContain('from mistralai import Mistral');

    const togetherPy = generateSnippetForEntry({
      provider: 'Together AI',
      baseUrl: 'https://api.together.xyz/v1',
      models: ['meta-llama/Llama-3.3-70B-Instruct-Turbo-Free'],
      language: 'python',
    });
    expect(togetherPy).toContain('from together import Together');

    const hfPy = generateSnippetForEntry({
      provider: 'Hugging Face',
      baseUrl: 'https://router.huggingface.co/v1',
      models: ['deepseek-ai/DeepSeek-R1'],
      language: 'python',
    });
    expect(hfPy).toContain('from huggingface_hub import InferenceClient');

    const xaiPy = generateSnippetForEntry({
      provider: 'xAI (Grok)',
      baseUrl: 'https://api.x.ai/v1',
      models: ['grok-3-mini'],
      language: 'python',
    });
    expect(xaiPy).toContain('from xai_sdk import Client');

    const ollamaPy = generateSnippetForEntry({
      provider: 'Ollama (Local)',
      baseUrl: 'http://localhost:11434',
      models: ['llama3.2'],
      language: 'python',
    });
    expect(ollamaPy).toContain('from ollama import Client');

    const deepseekJs = generateSnippetForEntry({
      provider: 'DeepSeek',
      baseUrl: 'https://api.deepseek.com',
      models: ['deepseek-chat'],
      language: 'javascript',
    });
    expect(deepseekJs).toContain('https://api.deepseek.com/chat/completions');
    expect(deepseekJs).not.toContain('OpenAI');

    const openRouter = PROVIDER_PRESETS.find((p) => p.id === 'openrouter');
    expect(openRouter?.suggestedModels.length).toBeGreaterThan(300);
    expect(openRouter?.suggestedModels).toContain('openrouter/free');
    for (const preset of PROVIDER_PRESETS) {
      expect(preset.suggestedModels.length).toBeGreaterThan(0);
    }
  });

  it('defaults background/bubble settings to false and disables bubble when background mode turns off', async () => {
    const service = new VaultService({ vaultPath, protector: createTestProtector() });
    await service.initialize();

    const initial = service.getSettings();
    expect(initial.runInBackground).toBe(false);
    expect(initial.floatingBubbleEnabled).toBe(false);
    expect(initial.globalShortcutEnabled).toBe(false);

    // Cannot keep floating bubble on while runInBackground is false
    const blocked = await service.updateSettings({
      floatingBubbleEnabled: true,
      globalShortcutEnabled: true,
    });
    expect(blocked.floatingBubbleEnabled).toBe(false);
    expect(blocked.globalShortcutEnabled).toBe(false);

    // Enable background mode + bubble + shortcut
    const enabled = await service.updateSettings({
      runInBackground: true,
      floatingBubbleEnabled: true,
      globalShortcutEnabled: true,
      bubblePosition: { x: 12, y: 340 },
    });
    expect(enabled.runInBackground).toBe(true);
    expect(enabled.floatingBubbleEnabled).toBe(true);
    expect(enabled.globalShortcutEnabled).toBe(true);
    expect(enabled.bubblePosition).toEqual({ x: 12, y: 340 });

    // Turning off background mode automatically disables bubble and shortcut
    const turnedOff = await service.updateSettings({ runInBackground: false });
    expect(turnedOff.runInBackground).toBe(false);
    expect(turnedOff.floatingBubbleEnabled).toBe(false);
    expect(turnedOff.globalShortcutEnabled).toBe(false);
  });

  it('defaults account to Default and persists custom provider accounts in savedAccounts', async () => {
    const service = new VaultService({ vaultPath, protector: createTestProtector() });
    await service.initialize();

    const defEntry = await service.createEntry(sampleInput({ account: '' }));
    expect(defEntry.account).toBe('Default');

    const workEntry = await service.createEntry(
      sampleInput({
        title: 'OpenAI Work',
        provider: 'OpenAI',
        account: 'work@company.com',
      })
    );
    expect(workEntry.account).toBe('work@company.com');

    const settings = service.getSettings();
    expect(settings.savedAccounts['openai']).toContain('work@company.com');
  });
});
