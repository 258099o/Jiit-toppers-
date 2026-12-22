import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLocalAssistantReply,
  hasExternalAiHandler,
  resolveAiPetEndpoint,
  sendAiPetMessage,
} from '../lib/ai-pet-bridge.mjs';

test('buildLocalAssistantReply answers JIIT attendance, placements, and hackathon queries', () => {
  assert.match(buildLocalAssistantReply('What is the 75% attendance rule?'), /75%/i);
  assert.match(buildLocalAssistantReply('Latest placement LPA?'), /published, linked sources/);
  assert.doesNotMatch(buildLocalAssistantReply('Latest placement LPA?'), /LPA by/);
  assert.match(buildLocalAssistantReply('Show hackathons'), /Hackathons/i);
});

test('sendAiPetMessage routes through teammate window handler when attached', async () => {
  const prev = globalThis.__JIIT_AI_CHAT_HANDLER__;
  globalThis.__JIIT_AI_CHAT_HANDLER__ = async (prompt, history, meta) =>
    `Custom Bot (${meta.section}): ${prompt} [${history.length}]`;

  try {
    assert.equal(hasExternalAiHandler(), true);
    const res = await sendAiPetMessage({
      prompt: 'Hello bot',
      history: [{ role: 'user', text: 'Hello bot' }],
      section: 'placements',
    });
    assert.equal(res.mode, 'connected_handler');
    assert.equal(res.reply, 'Custom Bot (placements): Hello bot [1]');
  } finally {
    globalThis.__JIIT_AI_CHAT_HANDLER__ = prev;
  }
});

test('sendAiPetMessage posts JSON to teammate endpoint when configured and falls back cleanly on error', async () => {
  assert.equal(resolveAiPetEndpoint(' https://api.example.com/chat '), 'https://api.example.com/chat');

  const okRes = await sendAiPetMessage({
    prompt: 'Best hackathon?',
    section: 'hackathons',
    customEndpoint: '/api/ai/chat',
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ reply: 'Smart India Hackathon is live!' }),
    }),
  });
  assert.equal(okRes.mode, 'connected_endpoint');
  assert.equal(okRes.reply, 'Smart India Hackathon is live!');

  const fallbackRes = await sendAiPetMessage({
    prompt: '75% attendance',
    section: 'academics',
    customEndpoint: '/api/ai/chat',
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  assert.equal(fallbackRes.mode, 'local_preview');
  assert.match(fallbackRes.reply, /75%/);
});
