/**
 * HomePage - Landing page for the chatbot application
 */

import { Link } from 'react-router-dom';
import { MessageSquare, Sparkles, Shield, Zap } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-950 dark:to-gray-900">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-gray-900 dark:text-white">AI Chatbot</span>
            </div>
            <div className="flex items-center gap-4">
              <Link
                to="/chat"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                Start Chatting
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-sm font-medium mb-8">
            <Sparkles className="w-4 h-4" />
            <span>Powered by NVIDIA NIM & NeMo Guardrails</span>
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-gray-900 dark:text-white mb-6 leading-tight">
            Conversational AI
            <br />
            <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              That Remembers
            </span>
          </h1>

          <p className="text-xl sm:text-2xl text-gray-600 dark:text-gray-300 mb-10 max-w-3xl mx-auto leading-relaxed">
            Chat with an intelligent assistant that maintains context across conversations.
            Powered by NVIDIA NIM with persistent memory via Supabase.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-20">
            <Link
              to="/chat"
              className="w-full sm:w-auto px-8 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold text-lg shadow-lg shadow-blue-600/25"
            >
              <MessageSquare className="w-5 h-5 inline mr-2" />
              New Conversation
            </Link>
            <Link
              to="/chat"
              className="w-full sm:w-auto px-8 py-4 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors font-semibold text-lg border border-gray-200 dark:border-gray-700"
            >
              View History
            </Link>
          </div>

          {/* Trust indicators */}
          <div className="flex flex-wrap items-center justify-center gap-8 text-gray-500 dark:text-gray-400 text-sm">
            <span className="flex items-center gap-1">
              <Shield className="w-4 h-4" />
              Private & Secure
            </span>
            <span className="flex items-center gap-1">
              <Zap className="w-4 h-4" />
              Fast Responses
            </span>
            <span className="flex items-center gap-1">
              <Sparkles className="w-4 h-4" />
              Context Aware
            </span>
          </div>
        </div>
      </main>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white dark:bg-gray-950">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Built for Production
            </h2>
            <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              Enterprise-grade architecture with modern best practices
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                icon: MessageSquare,
                title: "Multi-turn Conversations",
                desc: "Maintains context across messages with intelligent history management and token-aware trimming."
              },
              {
                icon: Sparkles,
                title: "Persistent Memory",
                desc: "Conversations saved to Supabase PostgreSQL with full history restoration on return."
              },
              {
                icon: Shield,
                title: "Production Ready",
                desc: "Structured error handling, retry logic, rate limiting, and comprehensive logging."
              }
            ].map((feature, index) => (
              <div
                key={index}
                className="p-6 rounded-2xl bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 hover:border-blue-200 dark:hover:border-blue-800 transition-colors"
              >
                <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mb-4">
                  <feature.icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tech Stack */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gray-50 dark:bg-gray-900">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Technology Stack
            </h2>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-4xl mx-auto">
            {[
              { name: "FastAPI", color: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300" },
              { name: "LangChain", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
              { name: "NVIDIA NIM", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
              { name: "Supabase", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
              { name: "React 19", color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300" },
              { name: "Tailwind CSS", color: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300" },
              { name: "Vite", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300" },
              { name: "TypeScript", color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300" },
            ].map((tech, index) => (
              <div
                key={index}
                className={`px-4 py-3 rounded-xl text-center font-medium ${tech.color} border border-transparent`}
              >
                {tech.name}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-r from-blue-600 to-purple-600">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Ready to Start Chatting?
          </h2>
          <p className="text-blue-100 mb-8 text-lg">
            Create your first conversation and experience AI with persistent memory.
          </p>
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 px-8 py-4 bg-white text-blue-600 rounded-xl hover:bg-blue-50 transition-colors font-semibold text-lg shadow-xl"
          >
            <MessageSquare className="w-5 h-5" />
            Start New Conversation
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 lg:px-8 bg-white dark:bg-gray-950 border-t border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto text-center text-gray-500 dark:text-gray-400 text-sm">
          <p>Built with FastAPI, NVIDIA NIM & Supabase</p>
        </div>
      </footer>
    </div>
  );
}