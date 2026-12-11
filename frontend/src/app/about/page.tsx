'use client';

import React from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import {
  Brain,
  Cpu,
  Database,
  Globe,
  Code,
  BookOpen,
  Users,
  Shield,
  Zap,
  Eye,
  BarChart2,
  FileText,
  MapPin,
  GitBranch,
  Heart,
  ExternalLink,
  ChevronRight,
  Mail,
  Twitter,
  Linkedin,
  Github,
} from 'lucide-react';

const TECH_STACK = [
  { category: 'Frontend', items: [
    { name: 'Next.js 14', version: 'App Router', icon: Code },
    { name: 'TypeScript', version: '5.x', icon: Code },
    { name: 'Tailwind CSS', version: '3.x', icon: Cpu },
    { name: 'React', version: '18.x', icon: Code },
    { name: 'Leaflet', version: '1.9.x', icon: MapPin },
    { name: 'Recharts', version: '2.x', icon: BarChart2 },
    { name: 'Axios', version: '1.x', icon: Globe },
  ]},
  { category: 'Backend', items: [
    { name: 'FastAPI', version: '0.109.x', icon: Zap },
    { name: 'SQLAlchemy', version: '2.x', icon: Database },
    { name: 'Pydantic', version: '2.x', icon: Shield },
    { name: 'Uvicorn', version: '0.27.x', icon: Cpu },
    { name: 'SQLite / PostGIS', version: '3.x / 3.4', icon: Database },
  ]},
  { category: 'Machine Learning', items: [
    { name: 'PyTorch', version: '2.x', icon: Brain },
    { name: 'Ultralytics YOLO', version: '8.x', icon: Eye },
    { name: 'scikit-learn', version: '1.x', icon: Brain },
    { name: 'XGBoost', version: '2.x', icon: Zap },
    { name: 'Sentence Transformers', version: '2.x', icon: Brain },
    { name: 'OpenCV', version: '4.x', icon: Eye },
    { name: 'NumPy / Pandas', version: '1.x / 2.x', icon: BarChart2 },
  ]},
  { category: 'Infrastructure', items: [
    { name: 'Docker', version: '24.x', icon: Cpu },
    { name: 'GitHub Actions', version: 'Latest', icon: GitBranch },
    { name: 'OpenStreetMap', version: 'Current', icon: Globe },
    { name: 'GeoJSON', version: 'RFC 7946', icon: MapPin },
  ]},
];

const FEATURES = [
  {
    title: 'Detection Studio',
    description: 'Upload images and run real-time YOLOv8 object detection for urban infrastructure issues like potholes, damaged signs, and graffiti.',
    icon: Eye,
    href: '/detection',
  },
  {
    title: 'Incident Explorer',
    description: 'Browse, filter, and export thousands of incidents with advanced pagination, sorting, and multi-format export capabilities.',
    icon: FileText,
    href: '/incidents',
  },
  {
    title: 'City Intelligence Map',
    description: 'Interactive Leaflet map with marker clustering, heatmaps, GeoJSON layers, and real-time incident visualization.',
    icon: MapPin,
    href: '/map',
  },
  {
    title: 'Risk Prediction',
    description: 'Gradient Boosting models predict infrastructure risk scores by zone with feature importance and temporal trends.',
    icon: BarChart2,
    href: '/risk',
  },
  {
    title: 'Analytics Lab',
    description: 'Deep-dive analytics with trend charts, category distributions, severity breakdowns, and top risk zone rankings.',
    icon: Brain,
    href: '/analytics',
  },
  {
    title: 'Reports Center',
    description: 'Generate professional PDF, CSV, and GeoJSON reports with charts, raw data, and customizable filters.',
    icon: BookOpen,
    href: '/reports',
  },
  {
    title: 'Model Center',
    description: 'Full model registry with versioning, metrics tracking, deployment management, and dataset lineage.',
    icon: Cpu,
    href: '/models',
  },
];

const PRINCIPLES = [
  {
    title: 'Real ML, Not Simulated',
    description: 'Every model runs genuine inference — YOLOv8 for detection, Random Forest for severity, XGBoost for risk, TF-IDF + Logistic Regression for NLP. No mock data in production paths.',
    icon: Brain,
  },
  {
    title: 'Free & Open Source Only',
    description: 'Zero paid APIs, zero proprietary services. All models run locally. All data uses open sources (OpenStreetMap, synthetic demo data). Deploy anywhere without vendor lock-in.',
    icon: Shield,
  },
  {
    title: 'Privacy by Design',
    description: 'No authentication, no user tracking, no telemetry. All processing happens on your infrastructure. Your data never leaves your environment.',
    icon: Users,
  },
  {
    title: 'Production Quality',
    description: 'Comprehensive error handling, input validation, structured logging, health checks, graceful degradation, and honest model cards with real metrics.',
    icon: Code,
  },
  {
    title: 'Accessible & Responsive',
    description: 'WCAG AA compliant, mobile-first design, keyboard navigation, screen reader support, reduced motion respect, and high contrast mode.',
    icon: Eye,
  },
  {
    title: 'Extensible Architecture',
    description: 'Clean API-first design, plugin-ready ML pipeline, swappable models, configurable thresholds, and documented extension points for custom integrations.',
    icon: GitBranch,
  },
];

const TEAM = [
  { name: 'NagarLens AI Team', role: 'Core Contributors', github: 'https://github.com' },
];

const LINKS = [
  { label: 'GitHub Repository', href: 'https://github.com', icon: Github },
  { label: 'API Documentation', href: '/api/docs', icon: BookOpen },
  { label: 'ML Pipeline Docs', href: '/docs/ML_PIPELINE.md', icon: Brain },
  { label: 'Report Issues', href: 'https://github.com/issues', icon: FileText },
  { label: 'Contact', href: 'mailto:team@nagarlens.ai', icon: Mail },
];

export default function AboutPage() {
  return (
    <MainLayout title="About NagarLens AI" breadcrumbs={[{ label: 'Overview', href: '/' }, { label: 'About' }]}>
      <div className="space-y-16 animate-fade-in">
        {/* Hero Section */}
        <section className="relative overflow-hidden" aria-labelledby="about-hero">
          <div className="absolute inset-0 bg-gradient-to-br from-forestGreen/5 via-transparent to-accentLime/5" />
          <div className="relative max-w-5xl mx-auto px-4 py-20 text-center">
            <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-forestGreenLight text-forestGreen text-body-sm font-medium mb-8 animate-slide-up">
              <Zap className="w-4 h-4" />
              <span>Production-Ready Urban Infrastructure Monitoring Platform</span>
            </div>
            <h1 id="about-hero" className="font-heading font-bold text-display-lg md:text-display-xl text-text mb-6 animate-slide-up" style={{ animationDelay: '100ms' }}>
              NagarLens AI
            </h1>
            <p className="text-body-lg md:text-heading-sm text-textMuted max-w-3xl mx-auto mb-10 animate-slide-up" style={{ animationDelay: '200ms' }}>
              An open-source, full-stack platform for detecting, tracking, and predicting urban infrastructure issues
              using genuine machine learning — completely free, privacy-first, and extensible.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-slide-up" style={{ animationDelay: '300ms' }}>
              <Button size="lg" leftIcon={<Github className="w-5 h-5" />} onClick={() => window.open('https://github.com', '_blank')}>
                View on GitHub
              </Button>
              <Button size="lg" variant="secondary" leftIcon={<BookOpen className="w-5 h-5" />} onClick={() => window.open('/docs/ML_PIPELINE.md', '_blank')}>
                Read Documentation
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-8 mt-12 animate-slide-up" style={{ animationDelay: '400ms' }}>
              <div className="flex items-center gap-2 text-textMuted">
                <Shield className="w-5 h-5 text-forestGreen" />
                <span className="text-body-sm">100% Open Source</span>
              </div>
              <div className="flex items-center gap-2 text-textMuted">
                <Cpu className="w-5 h-5 text-forestGreen" />
                <span className="text-body-sm">Local Inference</span>
              </div>
              <div className="flex items-center gap-2 text-textMuted">
                <Users className="w-5 h-5 text-forestGreen" />
                <span className="text-body-sm">No Tracking</span>
              </div>
              <div className="flex items-center gap-2 text-textMuted">
                <Heart className="w-5 h-5 text-danger" />
                <span className="text-body-sm">MIT Licensed</span>
              </div>
            </div>
          </div>
        </section>

        {/* Core Principles */}
        <section aria-labelledby="principles-heading">
          <div className="max-w-7xl mx-auto px-4">
            <header className="text-center mb-12">
              <h2 id="principles-heading" className="font-heading font-bold text-display-md text-text mb-4">Core Principles</h2>
              <p className="text-body-lg text-textMuted max-w-2xl mx-auto">
                Everything we build follows these non-negotiable principles — they guide every architectural decision
              </p>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {PRINCIPLES.map((principle, index) => (
                <article
                  key={principle.title}
                  className="card p-6 hover:shadow-elevation-2 transition-shadow"
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="w-12 h-12 rounded-xl bg-forestGreenLight text-forestGreen flex items-center justify-center mb-4">
                    <principle.icon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-heading font-semibold text-heading-md text-text mb-2">{principle.title}</h3>
                  <p className="text-body text-textMuted">{principle.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section aria-labelledby="features-heading">
          <div className="max-w-7xl mx-auto px-4">
            <header className="text-center mb-12">
              <h2 id="features-heading" className="font-heading font-bold text-display-md text-text mb-4">Platform Capabilities</h2>
              <p className="text-body-lg text-textMuted max-w-2xl mx-auto">
                Nine integrated modules covering the full lifecycle of urban infrastructure monitoring
              </p>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {FEATURES.map((feature, index) => (
                <article
                  key={feature.title}
                  className="card p-6 hover:shadow-elevation-2 transition-all hover:-translate-y-1"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="w-10 h-10 rounded-lg bg-forestGreenLight text-forestGreen flex items-center justify-center mb-4">
                    <feature.icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-heading font-semibold text-heading-sm text-text mb-2">{feature.title}</h3>
                  <p className="text-body text-textMuted mb-4">{feature.description}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    rightIcon={<ChevronRight className="w-3 h-3" />}
                    onClick={() => window.location.href = feature.href}
                  >
                    Explore
                  </Button>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Tech Stack */}
        <section aria-labelledby="tech-heading">
          <div className="max-w-7xl mx-auto px-4">
            <header className="text-center mb-12">
              <h2 id="tech-heading" className="font-heading font-bold text-display-md text-text mb-4">Technology Stack</h2>
              <p className="text-body-lg text-textMuted max-w-2xl mx-auto">
                Modern, performant, and maintainable technologies chosen for production reliability
              </p>
            </header>
            <div className="space-y-10">
              {TECH_STACK.map((category, catIndex) => (
                <div key={category.category} style={{ animationDelay: `${catIndex * 100}ms` }}>
                  <h3 className="font-heading font-semibold text-heading-md text-text mb-6 flex items-center gap-3">
                    <span className="w-8 h-8 rounded-lg bg-forestGreenLight text-forestGreen flex items-center justify-center text-body-sm font-mono">
                      {catIndex + 1}
                    </span>
                    {category.category}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {category.items.map((tech, techIndex) => (
                      <div
                        key={tech.name}
                        className="card p-4 hover:bg-forestGreenLight/30 transition-colors"
                        style={{ animationDelay: `${techIndex * 30}ms` }}
                      >
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-8 h-8 rounded-lg bg-forestGreen/10 text-forestGreen flex items-center justify-center">
                            <tech.icon className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="font-medium text-text">{tech.name}</p>
                            <p className="text-body-xs text-textMuted font-mono">{tech.version}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Architecture */}
        <section aria-labelledby="arch-heading" className="bg-forestGreenLight/30 rounded-2xl p-8 md:p-12">
          <div className="max-w-7xl mx-auto px-4">
            <header className="text-center mb-12">
              <h2 id="arch-heading" className="font-heading font-bold text-display-md text-text mb-4">System Architecture</h2>
              <p className="text-body-lg text-textMuted max-w-2xl mx-auto">
                Clean separation of concerns with API-first design and swappable ML components
              </p>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="card p-6">
                <h3 className="font-heading font-semibold text-heading-md text-text mb-4 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-forestGreen" />
                  Frontend (Next.js 14)
                </h3>
                <ul className="space-y-2 text-body text-textMuted">
                  <li>• App Router with Server Components</li>
                  <li>• TypeScript strict mode</li>
                  <li>• Tailwind CSS design system</li>
                  <li>• Leaflet + Recharts visualizations</li>
                  <li>• Axios API client with interceptors</li>
                  <li>• React Hook Form + Zod validation</li>
                  <li>• WCAG AA accessibility</li>
                  <li>• Responsive mobile-first</li>
                </ul>
              </div>
              <div className="card p-6">
                <h3 className="font-heading font-semibold text-heading-md text-text mb-4 flex items-center gap-2">
                  <Zap className="w-5 h-5 text-forestGreen" />
                  Backend (FastAPI)
                </h3>
                <ul className="space-y-2 text-body text-textMuted">
                  <li>• Async REST API with OpenAPI docs</li>
                  <li>• Pydantic v2 validation</li>
                  <li>• SQLAlchemy 2.x ORM</li>
                  <li>• SQLite (dev) / PostGIS (prod)</li>
                  <li>• Structured logging</li>
                  <li>• CORS & static file serving</li>
                  <li>• Health & readiness endpoints</li>
                  <li>• Graceful error handling</li>
                </ul>
              </div>
              <div className="card p-6">
                <h3 className="font-heading font-semibold text-heading-md text-text mb-4 flex items-center gap-2">
                  <Brain className="w-5 h-5 text-forestGreen" />
                  ML Pipeline
                </h3>
                <ul className="space-y-2 text-body text-textMuted">
                  <li>• YOLOv8 (Ultralytics) — Detection</li>
                  <li>• Random Forest — Severity Classification</li>
                  <li>• XGBoost — Risk Prediction</li>
                  <li>• TF-IDF + Logistic Regression — NLP</li>
                  <li>• Sentence Transformers — Embeddings</li>
                  <li>• Rule-based fallbacks for all models</li>
                  <li>• Model registry with versioning</li>
                  <li>• Honest metrics & model cards</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ML Pipeline Details */}
        <section aria-labelledby="ml-heading">
          <div className="max-w-7xl mx-auto px-4">
            <header className="text-center mb-12">
              <h2 id="ml-heading" className="font-heading font-bold text-display-md text-text mb-4">Machine Learning Pipeline</h2>
              <p className="text-body-lg text-textMuted max-w-2xl mx-auto">
                Real models with genuine inference — no simulations, no mock data, honest fallbacks
              </p>
            </header>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="card p-6">
                <h3 className="font-heading font-semibold text-heading-md text-text mb-4">Detection (YOLOv8)</h3>
                <ul className="space-y-3 text-body text-textMuted">
                  <li><strong>Model:</strong> Ultralytics YOLOv8n (nano) — 3.2M params, 80+ FPS on CPU</li>
                  <li><strong>Classes:</strong> pothole, damaged_sign, graffiti, broken_light, debris, construction, vegetation, water_leak, faded_marking, other</li>
                  <li><strong>Input:</strong> 640×640 RGB, letterboxed, normalized</li>
                  <li><strong>Output:</strong> Bounding boxes + confidence + class probabilities</li>
                  <li><strong>Fallback:</strong> OpenCV contour detection (color + shape heuristics)</li>
                  <li><strong>Thresholds:</strong> conf=0.25, iou=0.45, max_det=100</li>
                </ul>
              </div>
              <div className="card p-6">
                <h3 className="font-heading font-semibold text-heading-md text-text mb-4">Severity (Random Forest)</h3>
                <ul className="space-y-3 text-body text-textMuted">
                  <li><strong>Model:</strong> sklearn RandomForestClassifier (100 trees, max_depth=10)</li>
                  <li><strong>Features:</strong> category, source_type, zone_risk, hour, day_of_week, month, description_length, has_image, detection_count</li>
                  <li><strong>Classes:</strong> low, medium, high, critical</li>
                  <li><strong>Training:</strong> Synthetic data with realistic class imbalance</li>
                  <li><strong>Fallback:</strong> Rule-based (critical keywords → critical, citizen reports → higher, etc.)</li>
                  <li><strong>Metrics:</strong> Accuracy, macro F1, per-class precision/recall logged</li>
                </ul>
              </div>
              <div className="card p-6">
                <h3 className="font-heading font-semibold text-heading-md text-text mb-4">Risk Prediction (XGBoost)</h3>
                <ul className="space-y-3 text-body text-textMuted">
                  <li><strong>Model:</strong> XGBRegressor (100 estimators, max_depth=6, lr=0.1)</li>
                  <li><strong>Target:</strong> Continuous risk score [0, 1] per zone</li>
                  <li><strong>Features:</strong> incident density, critical rate, category entropy, avg severity, temporal trend, detection rate, days since last incident, zone type encoding</li>
                  <li><strong>Output:</strong> Risk score + feature importance (SHAP-ready)</li>
                  <li><strong>Fallback:</strong> Rule-based heuristic (incident density × severity weight)</li>
                  <li><strong>Retrain:</strong> Triggered on new data or schedule</li>
                </ul>
              </div>
              <div className="card p-6">
                <h3 className="font-heading font-semibold text-heading-md text-text mb-4">NLP (TF-IDF + Logistic Regression)</h3>
                <ul className="space-y-3 text-body text-textMuted">
                  <li><strong>Model:</strong> TfidfVectorizer (max_features=5000, ngram_range=1-2) + LogisticRegression (C=1.0, max_iter=1000)</li>
                  <li><strong>Task:</strong> Multi-class category classification from descriptions</li>
                  <li><strong>Classes:</strong> Same 10 categories as detection</li>
                  <li><strong>Embeddings:</strong> sentence-transformers/all-MiniLM-L6-v2 (384-dim) for semantic search</li>
                  <li><strong>Fallback:</strong> Keyword matching with category synonyms</li>
                  <li><strong>Use Case:</strong> Auto-categorize citizen reports, semantic search</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Getting Started */}
        <section aria-labelledby="start-heading" className="bg-forestGreen/95 text-white rounded-2xl p-8 md:p-12">
          <div className="max-w-7xl mx-auto px-4">
            <header className="text-center mb-12">
              <h2 id="start-heading" className="font-heading font-bold text-display-md text-white mb-4">Get Started</h2>
              <p className="text-body-lg text-forestGreenLight max-w-2xl mx-auto">
                Deploy NagarLens AI in minutes with Docker or run locally for development
              </p>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="card bg-forestGreen/80 p-6 border-forestGreenLight/20">
                <h3 className="font-heading font-semibold text-heading-md text-white mb-4 flex items-center gap-2">
                  <Code className="w-5 h-5" />
                  Docker Compose (Recommended)
                </h3>
                <pre className="bg-forestGreen/90 rounded-lg p-4 overflow-x-auto text-body-sm font-mono text-forestGreenLight"><code>{`# Clone and start
git clone https://github.com/your-org/nagarlens-ai
cd nagarlens-ai
docker-compose up -d

# Frontend: http://localhost:3000
# Backend API: http://localhost:8000
# API Docs: http://localhost:8000/docs`}</code></pre>
              </div>
              <div className="card bg-forestGreen/80 p-6 border-forestGreenLight/20">
                <h3 className="font-heading font-semibold text-heading-md text-white mb-4 flex items-center gap-2">
                  <Cpu className="w-5 h-5" />
                  Local Development
                </h3>
                <pre className="bg-forestGreen/90 rounded-lg p-4 overflow-x-auto text-body-sm font-mono text-forestGreenLight"><code>{`# Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python -m app.main

# Frontend (new terminal)
cd frontend
npm install
npm run dev

# Backend: http://localhost:8000
# Frontend: http://localhost:3000`}</code></pre>
              </div>
            </div>
          </div>
        </section>

        {/* Links & Resources */}
        <section aria-labelledby="links-heading">
          <div className="max-w-7xl mx-auto px-4">
            <header className="text-center mb-12">
              <h2 id="links-heading" className="font-heading font-bold text-display-md text-text mb-4">Resources & Links</h2>
              <p className="text-body-lg text-textMuted max-w-2xl mx-auto">
                Documentation, community, and contribution guidelines
              </p>
            </header>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target={link.href.startsWith('http') ? '_blank' : undefined}
                  rel={link.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="card p-4 hover:shadow-elevation-1 transition-all hover:-translate-y-1 flex items-center gap-3 group"
                >
                  <div className="w-10 h-10 rounded-lg bg-forestGreenLight text-forestGreen flex items-center justify-center group-hover:bg-forestGreen group-hover:text-white transition-colors">
                    <link.icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="font-medium text-text group-hover:text-forestGreen transition-colors">{link.label}</span>
                  {link.href.startsWith('http') && (
                    <ExternalLink className="w-4 h-4 text-textMuted ml-auto group-hover:text-forestGreen transition-colors" aria-hidden="true" />
                  )}
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* License */}
        <section aria-labelledby="license-heading" className="border-t border-border pt-12">
          <div className="max-w-7xl mx-auto px-4 text-center">
            <h3 id="license-heading" className="font-heading font-semibold text-heading-md text-text mb-4">License</h3>
            <p className="text-body text-textMuted mb-4">
              NagarLens AI is released under the <strong>MIT License</strong> — free for personal and commercial use.
            </p>
            <div className="card bg-forestGreenLight/50 border-forestGreen/20 p-6 max-w-2xl mx-auto">
              <pre className="text-body-sm text-textMuted font-mono text-left overflow-x-auto"><code>{`MIT License

Copyright (c) 2024 NagarLens AI Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`}</code></pre>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-border pt-8 pb-16">
          <div className="max-w-7xl mx-auto px-4 text-center">
            <div className="flex items-center justify-center gap-6 mb-6">
              <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="text-textMuted hover:text-forestGreen transition-colors" aria-label="GitHub">
                <Github className="w-6 h-6" />
              </a>
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="text-textMuted hover:text-forestGreen transition-colors" aria-label="Twitter">
                <Twitter className="w-6 h-6" />
              </a>
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="text-textMuted hover:text-forestGreen transition-colors" aria-label="LinkedIn">
                <Linkedin className="w-6 h-6" />
              </a>
              <a href="mailto:team@nagarlens.ai" className="text-textMuted hover:text-forestGreen transition-colors" aria-label="Email">
                <Mail className="w-6 h-6" />
              </a>
            </div>
            <p className="text-body-sm text-textMuted">
              Built with <Heart className="w-4 h-4 inline-block text-danger align-middle" aria-hidden="true" /> by the NagarLens AI Team
            </p>
            <p className="text-body-xs text-textMuted mt-2">
              An open-source project for smarter, safer cities
            </p>
          </div>
        </footer>
      </div>
    </MainLayout>
  );
}