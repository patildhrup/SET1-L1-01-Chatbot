/**
 * WelcomeScreen - Beautiful empty state shown when no conversation is active.
 * Features suggested prompts to help users get started.
 */

import { useState } from 'react';
import { MessageSquare, Sparkles, Zap, Shield, Clock } from 'lucide-react';

const suggestedPrompts = [
  {
    title: 'Explain a complex topic',
    description: 'Ask me to explain quantum computing, how the internet works, or any topic in simple terms.',
    prompt: 'Explain how large language models work in simple terms that a beginner can understand.',
  },
  {
    title: 'Help with code',
    description: 'Get help writing, debugging, or reviewing code in any programming language.',
    prompt: 'Write a Python function to fetch data from an API with proper error handling.',
  },
  {
    title: 'Creative writing',
    description: 'Draft emails, stories, poems, or blog posts with AI assistance.',
    prompt: 'Write a short, professional email asking for a meeting next week.',
  },
  {
    title: 'Summarize text',
    description: 'Paste an article or document and get a concise summary with key points.',
    prompt: 'Summarize the key takeaways from a long meeting transcript into bullet points.',
  },
];

export default function WelcomeScreen({ onNewConversation, onSelectPrompt }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-950 p-8 text-center">
      <div className="max-w-2xl">
        {/* Hero icon */}
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-blue-100 dark:bg-blue-900/30 mb-6">
          <MessageSquare className="w-10 h-10 text-blue-600 dark:text-blue-400" />
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-3">
          Start a new conversation
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-300 mb-10 max-w-lg mx-auto">
          Ask me anything — I can help with writing, analysis, coding, and more. Your conversations are saved automatically.
        </p>

        {/* Suggested prompts */}
        <div className="space-y-3 w-full">
          <h2 className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2 px-2 text-left">
            Try one of these
          </h2>
          {suggestedPrompts.map((item) => (
            <button
              key={item.title}
              onClick={() => onSelectPrompt(item.prompt)}
              className="w-full flex items-center gap-4 px-4 py-3.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all text-left"
            >
              <div className="w-9 h-9 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-5 h-5 text-blue-500 dark:text-blue-400" />
              </div>
              <div className="flex-1 text-left">
                <h3 className="font-medium text-gray-900 dark:text-white">{item.title}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">{item.description}</p>
              </div>
              <Zap className="w-4 h-4 text-gray-300 dark:text-gray-600" />
            </button>
          ))}
        </div>

        <div className="mt-10 flex items-center justify-center gap-4 text-gray-400 dark:text-gray-500 text-sm">
          <Shield className="w-4 h-4" />
          <span>Private &amp; secure</span>
          <span className="w-px h-3 bg-gray-300 dark:bg-gray-600 mx-1" aria-hidden="true" />
          <Clock className="w-4 h-4" />
          <span>History saved automatically</span>
        </div>

        <button
          onClick={onNewConversation}
          className="mt-10 px-8 py-3.5 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-600/25 flex items-center gap-2"
        >
          <MessageSquare className="w-5 h-5" />
          New Conversation
        </button>
      </div>
    </div>
  );
}
