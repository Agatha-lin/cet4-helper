import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { vocab } from './data/vocab';
import { translationSentences } from './data/translationSentences';
import { sentencePatterns, paragraphCompletions } from './data/writingPatterns';
import { writingTemplates } from './data/writingTemplates';
import { longSentences } from './data/longSentences';
import './styles.css';

const CHAT_STORAGE_KEY = 'english-training-chat-history';
const WRONG_WORDS_KEY = 'wrongWords';
const STUDIED_WORDS_KEY = 'studiedWords';
const MISSED_KEYWORDS_KEY = 'missedTranslationKeywords';
const MISTAKE_STATS_KEY = 'mistakeStats';

const quickActions = ['单词测试', '翻译训练', '写作训练', '听力复盘', '阅读分析', '长难句', '我的薄弱项'];
const vocabModes = ['英译中', '中译英', '选择题'];
const writingModes = ['句子仿写', '段落补全', '作文模板'];
const listeningReasons = ['听不出连读', '生词太多', '反应慢', '数字时间错误', '没抓住转折'];
const readingReasons = ['定位错误', '生词影响', '长难句没读懂', '选项干扰', '主旨判断错'];

const initialMessages = [
  {
    id: crypto.randomUUID(),
    role: 'assistant',
    text: '你好，我是你的英语训练助手。选择上方训练按钮开始专项练习。',
    time: new Date().toISOString()
  }
];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function loadMessages() {
  const parsed = readJson(CHAT_STORAGE_KEY, initialMessages);
  return Array.isArray(parsed) && parsed.length > 0 ? parsed : initialMessages;
}

function sampleOne(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function normalizeAnswer(value) {
  return value.trim().toLowerCase().replace(/[.,!?;:'"’“”()\s]+/g, ' ');
}

function includesChineseAnswer(input, meaning) {
  const answer = input.trim();
  return meaning.split(/[；;，,、/]/).some((part) => part.trim() && answer.includes(part.trim()));
}

function formatTime(value) {
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

function keywordCoverage(input, keywords) {
  const normalized = normalizeAnswer(input);
  const covered = keywords.filter((keyword) => normalized.includes(normalizeAnswer(keyword)));
  const missed = keywords.filter((keyword) => !normalized.includes(normalizeAnswer(keyword)));
  const score = keywords.length ? Math.round((covered.length / keywords.length) * 100) : 0;
  return { covered, missed, score };
}

function createVocabQuestion(mode = sampleOne(vocabModes)) {
  const studiedWords = readJson(STUDIED_WORDS_KEY, []);
  const studiedSet = new Set(studiedWords.map((item) => item.word));
  const unstudied = vocab.filter((item) => !studiedSet.has(item.word));
  const word = sampleOne(unstudied.length ? unstudied : vocab);
  const otherOptions = shuffle(vocab.filter((item) => item.word !== word.word)).slice(0, 3).map((item) => item.meaning);
  return { type: 'vocab', mode, word, options: mode === '选择题' ? shuffle([word.meaning, ...otherOptions]) : [] };
}

function createTranslationQuestion() {
  return { type: 'translation', sentence: sampleOne(translationSentences) };
}

function reasonAdvice(module, reason) {
  const advice = {
    听不出连读: '复盘时把原文按意群断开，重点跟读连读和弱读位置。',
    生词太多: '先整理高频生词，再用原句复听，避免只背孤立单词。',
    反应慢: '用 1.1 倍速以下做精听，训练听到关键词后立刻写下缩写。',
    数字时间错误: '单独练年份、价格、时间和序数词，听到数字先记录原始形式。',
    没抓住转折: '重点标记 but, however, yet, actually 后面的信息。',
    定位错误: '先读题干核心词，再回原文找同义替换，不要只匹配原词。',
    生词影响: '先判断生词词性和上下文作用，避免一个词卡住整段。',
    长难句没读懂: '先找谓语动词，再找主语和宾语，最后处理从句和修饰语。',
    选项干扰: '比较选项差异，警惕绝对化、偷换对象和范围扩大。',
    主旨判断错: '优先看首尾段和转折句，主旨题不要被细节句带偏。'
  };
  return advice[reason] ?? `${module}错因已记录。建议下次复盘时把错误题号、原文依据和正确选项原因放在一起看。`;
}

function App() {
  const [messages, setMessages] = useState(loadMessages);
  const [draft, setDraft] = useState('');
  const [activeTask, setActiveTask] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => saveJson(CHAT_STORAGE_KEY, messages), [messages]);
  useEffect(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }), [messages]);

  function appendMessage(role, text) {
    setMessages((current) => [...current, { id: crypto.randomUUID(), role, text, time: new Date().toISOString() }]);
  }

  function addWrongWord(word) {
    const current = readJson(WRONG_WORDS_KEY, []);
    const next = [{ ...word, missedAt: new Date().toISOString() }, ...current.filter((item) => item.word !== word.word)].slice(0, 100);
    saveJson(WRONG_WORDS_KEY, next);
  }

  function markStudiedWord(word, correct) {
    const current = readJson(STUDIED_WORDS_KEY, []);
    const previous = current.find((item) => item.word === word.word);
    const nextItem = {
      word: word.word,
      meaning: word.meaning,
      attempts: (previous?.attempts ?? 0) + 1,
      correctCount: (previous?.correctCount ?? 0) + (correct ? 1 : 0),
      lastCorrect: correct,
      studiedAt: new Date().toISOString()
    };
    const next = [nextItem, ...current.filter((item) => item.word !== word.word)];
    saveJson(STUDIED_WORDS_KEY, next);
  }

  function addMissedKeywords(keywords) {
    if (keywords.length === 0) return;
    saveJson(MISSED_KEYWORDS_KEY, [...keywords, ...readJson(MISSED_KEYWORDS_KEY, [])].slice(0, 200));
  }

  function addMistakeStat(module, wrongCount, reason, extra = {}) {
    const current = readJson(MISTAKE_STATS_KEY, []);
    saveJson(MISTAKE_STATS_KEY, [
      { module, wrongCount: Number(wrongCount) || 0, reason, createdAt: new Date().toISOString(), ...extra },
      ...current
    ].slice(0, 200));
  }

  function describeVocabQuestion(question) {
    if (question.mode === '英译中') return `单词测试｜英译中\n\n${question.word.word}\n\n请输入中文意思。`;
    if (question.mode === '中译英') return `单词测试｜中译英\n\n${question.word.meaning}\n\n请输入对应英文单词。`;
    return `单词测试｜选择题\n\n${question.word.word}\n\n${question.options
      .map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`)
      .join('\n')}\n\n请输入 A/B/C/D 或完整选项。`;
  }

  function explainWord(word) {
    return `例句：${word.example}\n搭配：${word.collocation}\n易混词：${word.confusable}`;
  }

  function startVocab(mode) {
    const question = createVocabQuestion(mode);
    setActiveTask(question);
    appendMessage('assistant', describeVocabQuestion(question));
  }

  function startTranslation() {
    const question = createTranslationQuestion();
    setActiveTask(question);
    appendMessage('assistant', `翻译训练\n\n${question.sentence.zh}\n\n请输入英文翻译；如果不会，输入“不会”。`);
  }

  function startWriting(mode = '句子仿写') {
    if (mode === '作文模板') {
      const item = sampleOne(writingTemplates);
      appendMessage('assistant', `作文模板｜${item.title}\n\n适用：${item.useCase}\n\n${item.template}`);
      setActiveTask(null);
      return;
    }

    const item = mode === '句子仿写' ? sampleOne(sentencePatterns) : sampleOne(paragraphCompletions);
    setActiveTask({ type: 'writing', mode, item });
    appendMessage('assistant', `写作训练｜${mode}｜${item.title}\n\n${mode === '句子仿写' ? `句型：${item.pattern}\n例句：${item.example}\n\n` : ''}${item.prompt}\n\n请直接输入你的答案。`);
  }

  function startListening() {
    setActiveTask({ type: 'listening', stage: 'count' });
    appendMessage('assistant', '听力复盘\n\n请输入本次听力错题数，例如：3');
  }

  function startReading() {
    setActiveTask({ type: 'reading', stage: 'count' });
    appendMessage('assistant', '阅读分析\n\n请输入本次阅读错题数，例如：2');
  }

  function startLongSentence() {
    const item = sampleOne(longSentences);
    setActiveTask({ type: 'longSentence', item });
    appendMessage('assistant', `长难句\n\n${item.sentence}\n\n请找出句子主干。`);
  }

  function handleVocabAnswer(content, question) {
    const { word, mode } = question;
    let correct = false;
    if (mode === '英译中') correct = includesChineseAnswer(content, word.meaning);
    else if (mode === '中译英') correct = normalizeAnswer(content) === normalizeAnswer(word.word);
    else {
      const upper = content.trim().toUpperCase();
      const selected = /^[A-D]$/.test(upper) ? question.options[upper.charCodeAt(0) - 65] : content.trim();
      correct = selected === word.meaning;
    }
    markStudiedWord(word, correct);
    if (!correct) addWrongWord(word);
    appendMessage('assistant', `${correct ? '回答正确。' : `回答错误。正确答案：${mode === '中译英' ? word.word : word.meaning}`}\n\n${explainWord(word)}`);
    setActiveTask(null);
  }

  function handleTranslationAnswer(content, question) {
    const sentence = question.sentence;
    if (content.trim() === '不会') {
      addMissedKeywords(sentence.keywords);
      appendMessage('assistant', `拆解：${sentence.breakdown}\n\n关键词：${sentence.keywords.join(' / ')}\n\n参考译文：${sentence.reference}`);
      setActiveTask(null);
      return;
    }
    const { covered, missed, score } = keywordCoverage(content, sentence.keywords);
    addMissedKeywords(missed);
    appendMessage('assistant', `关键词覆盖率：${score}%\n\n已覆盖：${covered.length ? covered.join(' / ') : '暂无'}\n漏掉：${missed.length ? missed.join(' / ') : '无'}\n\n反馈：${score >= 80 ? '核心信息基本完整，可以继续优化语序和表达自然度。' : '核心信息还不够完整，建议先补齐漏掉的关键词。'}\n\n参考译文：${sentence.reference}`);
    setActiveTask(null);
  }

  function handleWritingAnswer(content, task) {
    const { covered, missed, score } = keywordCoverage(content, task.item.keywords);
    appendMessage('assistant', `写作反馈｜${task.mode}\n\n关键词覆盖率：${score}%\n已覆盖：${covered.length ? covered.join(' / ') : '暂无'}\n待加强：${missed.length ? missed.join(' / ') : '无'}\n\n参考表达：${task.item.reference ?? task.item.example}\n\n建议：${score >= 70 ? '结构基本可用，下一步优化表达自然度。' : '先套准句型和核心词，再追求高级表达。'}`);
    setActiveTask(null);
  }

  function handleCountStage(content, task) {
    const count = Number.parseInt(content, 10);
    if (Number.isNaN(count) || count < 0) {
      appendMessage('assistant', '请输入数字，例如：3');
      return;
    }
    const nextTask = { ...task, stage: 'reason', wrongCount: count };
    setActiveTask(nextTask);
    appendMessage('assistant', `${task.type === 'listening' ? '听力' : '阅读'}错题数已记录：${count}\n\n请选择或输入主要错因。`);
  }

  function finishReason(reason, echoUser = false) {
    if (!activeTask || !['listening', 'reading'].includes(activeTask.type) || activeTask.stage !== 'reason') return;
    const module = activeTask.type === 'listening' ? '听力复盘' : '阅读分析';
    addMistakeStat(module, activeTask.wrongCount, reason);
    if (echoUser) appendMessage('user', reason);
    appendMessage('assistant', `错因建议：${reasonAdvice(module, reason)}${activeTask.type === 'listening' ? '\n\n你可以继续粘贴听力原文，我会做简单拆解；输入“跳过”结束。' : ''}`);
    setActiveTask(activeTask.type === 'listening' ? { ...activeTask, stage: 'transcript', reason } : null);
  }

  function handleReasonChoice(reason) {
    finishReason(reason, true);
  }

  function handleTranscript(content) {
    if (content.trim() === '跳过') {
      appendMessage('assistant', '听力复盘已结束。');
      setActiveTask(null);
      return;
    }
    const sentences = content.split(/[.!?。！？]/).map((item) => item.trim()).filter(Boolean);
    const words = content.toLowerCase().match(/[a-z]{5,}/g) ?? [];
    const frequent = [...new Set(words)].slice(0, 12);
    appendMessage('assistant', `听力原文拆解\n\n句子数：${sentences.length || 1}\n建议分段：${sentences.slice(0, 4).map((item, index) => `${index + 1}. ${item}`).join('\n') || content}\n\n可重点复听词：${frequent.length ? frequent.join(' / ') : '暂无明显英文关键词'}\n\n建议：先按意群暂停复述，再不看原文复听一遍。`);
    setActiveTask(null);
  }

  function handleLongSentenceAnswer(content, task) {
    const { score } = keywordCoverage(content, task.item.trunk.split(/[,\s]+/).filter((item) => item.length > 3));
    appendMessage('assistant', `主干参考：${task.item.trunk}\n\n你的主干接近度：${score}%\n\n结构讲解：${task.item.structure}\n\n参考翻译：${task.item.translation}`);
    setActiveTask(null);
  }

  function summarizeWeakness() {
    const wrongWords = readJson(WRONG_WORDS_KEY, []);
    const studiedWords = readJson(STUDIED_WORDS_KEY, []);
    const missedKeywords = readJson(MISSED_KEYWORDS_KEY, []);
    const stats = readJson(MISTAKE_STATS_KEY, []);
    const moduleTotals = stats.reduce((acc, item) => {
      acc[item.module] = (acc[item.module] ?? 0) + (Number(item.wrongCount) || 0);
      return acc;
    }, {});
    const weakestModules = Object.entries(moduleTotals).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const recentModules = stats.slice(0, 5).map((item) => `${item.module}：${item.reason}（${item.wrongCount}题）`);
    const wordSummary = wrongWords.length ? wrongWords.slice(0, 8).map((item) => `${item.word}（${item.meaning}）`).join('、') : '暂无错词';
    const studiedSummary = `已学 ${studiedWords.length} / ${vocab.length} 个，未学 ${Math.max(vocab.length - studiedWords.length, 0)} 个`;
    const keywordSummary = missedKeywords.length ? [...new Set(missedKeywords)].slice(0, 10).join('、') : '暂无漏掉关键词';
    const moduleSummary = weakestModules.length ? weakestModules.map(([name, count]) => `${name}${count}题`).join('、') : '暂无模块错因记录';
    const tomorrow = [
      wrongWords.length ? `复习错词 ${Math.min(wrongWords.length, 10)} 个，并各造 1 句。` : '完成 10 个四级词快速测试。',
      missedKeywords.length ? '重做 3 句翻译，重点补齐最近漏掉的关键词。' : '完成 2 句四级翻译训练。',
      weakestModules[0] ? `专项复盘 ${weakestModules[0][0]}，针对最高频错因做 15 分钟练习。` : '完成 1 次听力或阅读错因记录。'
    ];
    return `我的薄弱项\n\n单词进度：${studiedSummary}\n\n错词：${wordSummary}\n\n翻译漏掉关键词：${keywordSummary}\n\n最近薄弱模块：${moduleSummary}\n\n最近错因：${recentModules.length ? recentModules.join('；') : '暂无'}\n\n明天复习建议：\n1. ${tomorrow[0]}\n2. ${tomorrow[1]}\n3. ${tomorrow[2]}`;
  }

  function sendMessage(text = draft) {
    const content = text.trim();
    if (!content) return;
    appendMessage('user', content);
    setDraft('');

    if (activeTask?.type === 'vocab') return handleVocabAnswer(content, activeTask);
    if (activeTask?.type === 'translation') return handleTranslationAnswer(content, activeTask);
    if (activeTask?.type === 'writing') return handleWritingAnswer(content, activeTask);
    if ((activeTask?.type === 'listening' || activeTask?.type === 'reading') && activeTask.stage === 'count') return handleCountStage(content, activeTask);
    if ((activeTask?.type === 'listening' || activeTask?.type === 'reading') && activeTask.stage === 'reason') return finishReason(content);
    if (activeTask?.type === 'listening' && activeTask.stage === 'transcript') return handleTranscript(content);
    if (activeTask?.type === 'longSentence') return handleLongSentenceAnswer(content, activeTask);

    appendMessage('assistant', '请选择上方训练按钮开始专项练习。');
  }

  function handleQuickAction(action) {
    if (action === '单词测试') return startVocab();
    if (action === '翻译训练') return startTranslation();
    if (action === '写作训练') {
      appendMessage('user', action);
      appendMessage('assistant', '请选择写作训练类型：句子仿写、段落补全或作文模板。');
      setActiveTask({ type: 'writingMenu' });
      return;
    }
    if (action === '听力复盘') return startListening();
    if (action === '阅读分析') return startReading();
    if (action === '长难句') return startLongSentence();
    if (action === '我的薄弱项') {
      appendMessage('user', action);
      appendMessage('assistant', summarizeWeakness());
    }
  }

  function clearHistory() {
    setMessages(initialMessages);
    setActiveTask(null);
  }

  const reasonButtons = activeTask?.stage === 'reason' ? (activeTask.type === 'listening' ? listeningReasons : readingReasons) : [];
  const showWritingButtons = activeTask?.type === 'writingMenu';

  return (
    <main className="min-h-dvh bg-slate-100 text-slate-950">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-slate-50 shadow-2xl shadow-slate-300/60">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold tracking-normal">英语训练聊天助手</h1>
              <p className="text-xs text-slate-500">PWA · 四级专项训练</p>
            </div>
            <button type="button" onClick={clearHistory} className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 active:scale-95">清空</button>
          </div>
        </header>

        <section className="border-b border-slate-200 bg-white px-4 py-3">
          <div className="mb-2 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {quickActions.map((action) => (
              <button key={action} type="button" onClick={() => handleQuickAction(action)} className="shrink-0 rounded-full bg-teal-50 px-3.5 py-2 text-sm font-medium text-teal-800 ring-1 ring-inset ring-teal-100 active:scale-95">{action}</button>
            ))}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {vocabModes.map((mode) => (
              <button key={mode} type="button" onClick={() => startVocab(mode)} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200 active:scale-95">{mode}</button>
            ))}
            {showWritingButtons && writingModes.map((mode) => (
              <button key={mode} type="button" onClick={() => startWriting(mode)} className="shrink-0 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-100 active:scale-95">{mode}</button>
            ))}
            {reasonButtons.map((reason) => (
              <button key={reason} type="button" onClick={() => handleReasonChoice(reason)} className="shrink-0 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800 ring-1 ring-inset ring-rose-100 active:scale-95">{reason}</button>
            ))}
          </div>
        </section>

        <section className="flex-1 space-y-4 overflow-y-auto px-4 py-5">
          {messages.map((message) => {
            const isUser = message.role === 'user';
            return (
              <article key={message.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm ${isUser ? 'rounded-br-md bg-teal-700 text-white' : 'rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200'}`}>
                  <p className="whitespace-pre-wrap break-words">{message.text}</p>
                  <time className={`mt-1 block text-[11px] ${isUser ? 'text-teal-100' : 'text-slate-400'}`}>{formatTime(message.time)}</time>
                </div>
              </article>
            );
          })}
          <div ref={scrollRef} />
        </section>

        <form className="sticky bottom-0 border-t border-slate-200 bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
          <div className="flex items-end gap-2">
            <label className="sr-only" htmlFor="message-input">输入消息</label>
            <textarea id="message-input" value={draft} rows={1} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); } }} placeholder={activeTask ? '输入你的答案...' : '输入你的练习内容...'} className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-5 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-100" />
            <button type="submit" className="h-11 shrink-0 rounded-2xl bg-teal-700 px-4 text-sm font-semibold text-white shadow-sm shadow-teal-700/20 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-300" disabled={!draft.trim()}>发送</button>
          </div>
        </form>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
