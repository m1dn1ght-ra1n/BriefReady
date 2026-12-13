import React from 'react';
import { Link } from 'react-router-dom';
import {
  SearchCheck,
  FileText,
  ShieldCheck,
  HelpCircle,
  Gauge,
  AlertTriangle,
  Layers,
  PenTool,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Button from '../components/Button';
import Logo from '../components/Logo';

export default function LandingPage() {
  const features = [
    {
      icon: SearchCheck,
      title: 'Requirement Extraction',
      description:
        'Breaks down messy emails, Slack threads, and call notes into clear, distinct work items.',
    },
    {
      icon: FileText,
      title: 'Quote-Backed Evidence',
      description:
        'Every confirmed requirement links straight back to the exact line the client wrote.',
    },
    {
      icon: ShieldCheck,
      title: 'No-Guess Mode',
      description:
        'Stops AI from filling in blanks. Anything unstated stays marked "To be confirmed" until verified.',
    },
    {
      icon: HelpCircle,
      title: 'Straight Client Questions',
      description:
        'Writes direct, jargon-free questions you can send to the client before quoting or kicking off.',
    },
    {
      icon: Gauge,
      title: 'Readiness Score',
      description:
        'Scores how complete the spec actually is from 0 to 100 so you know if it is safe to start.',
    },
    {
      icon: AlertTriangle,
      title: 'Conflict Checks',
      description:
        'Catches contradictions early — like an "iOS-only" note paired with a day-one Android request.',
    },
    {
      icon: Layers,
      title: 'Scope-Risk Flags',
      description:
        'Spots missing deadlines, undefined deliverables, and tight budgets before work begins.',
    },
    {
      icon: PenTool,
      title: 'Client Portal & Exports',
      description:
        'Share a live intake link for client sign-off, track versions, or export clean Markdown and PDF.',
    },
  ];

  const steps = [
    {
      step: '01',
      title: 'Drop in raw notes',
      description: 'Paste whatever the client sent — emails, bullet lists, or rough call transcripts.',
    },
    {
      step: '02',
      title: 'Audit what is real',
      description: 'BriefReady separates confirmed facts from vague adjectives and missing specs.',
    },
    {
      step: '03',
      title: 'Close the open gaps',
      description: 'Send the generated questions or share a live client intake link to lock answers.',
    },
    {
      step: '04',
      title: 'Lock & export the brief',
      description: 'Move the brief from Draft to Approved and export a clean spec for kickoff.',
    },
  ];

  const benefits = [
    'Clearer conversations with non-technical clients',
    'Fewer surprises after a fixed-price quote is signed',
    'No more reformatting scattered discovery notes by hand',
    'Catch scope creep and contradictions before build week',
    'Realistic timelines backed by confirmed deliverables',
    'One shared brief for design, product, and engineering',
  ];

  return (
    <div id="home" className="min-h-screen flex flex-col bg-[#0B0C10] text-[#C5C6C7]">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative pt-16 pb-20 sm:pt-24 sm:pb-28 px-4 sm:px-6 lg:px-8 border-b border-white/10 overflow-hidden">
          {/* Subtle ambient radial glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[720px] h-[360px] rounded-full bg-[#66FCF1]/[0.06] blur-3xl"
          />

          <div className="relative max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#131A22] border border-[#45A29E]/40 text-xs font-medium text-[#66FCF1] mb-6">
              <ShieldCheck className="w-3.5 h-3.5 text-[#66FCF1]" />
              <span>No-Guess Mode — Nothing Invented From Thin Air</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.1]">
              Turn Messy Client Notes Into{' '}
              <span className="text-[#66FCF1]">Solid Project Plans.</span>
            </h1>

            <p className="mt-6 max-w-2xl mx-auto text-base sm:text-lg text-[#C5C6C7] leading-relaxed">
              Paste rough client emails, chat threads, or call notes. BriefReady pulls out what is
              actually confirmed, flags vague phrasing and missing specs, and writes straight
              questions to ask the client.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <Link to="/login">
                <Button variant="cyan" size="lg">
                  Start Free
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <a href="#features">
                <Button variant="darkOutline" size="lg">
                  See Features
                </Button>
              </a>
            </div>
          </div>

          {/* Interactive Triage Preview Card */}
          <div className="relative mt-16 max-w-5xl mx-auto">
            <div className="rounded-2xl bg-[#131A22] border border-[#66FCF1]/25 shadow-[0_0_50px_-15px_rgba(102,252,241,0.18)] overflow-hidden">
              {/* Window Top Bar */}
              <div className="px-5 py-3.5 bg-[#0B0C10]/80 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                  </div>
                  <span className="text-xs font-medium text-white">
                    Client Portal Redesign — Scope Check
                  </span>
                </div>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#66FCF1]/10 text-[#66FCF1] border border-[#66FCF1]/30 tabular-nums">
                  Readiness: 62 / 100
                </span>
              </div>

              {/* Asymmetric Triage Layout */}
              <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left / Primary Column: Confirmed in notes */}
                <div className="lg:col-span-7 rounded-xl bg-[#0B0C10]/70 border border-[#45A29E]/50 p-5 sm:p-6 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#66FCF1]">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Confirmed in notes</span>
                      </div>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#45A29E]/15 text-[#66FCF1] border border-[#45A29E]/30">
                        Verified
                      </span>
                    </div>

                    <h3 className="text-base sm:text-lg font-semibold text-white">
                      Role-based client login &amp; invoice history
                    </h3>

                    <p className="text-sm text-[#C5C6C7] leading-relaxed">
                      Directly requested in the client&apos;s email with clear user actions and
                      file output expectations.
                    </p>
                  </div>

                  <blockquote className="rounded-lg bg-[#131A22] border-l-2 border-[#66FCF1] px-4 py-3 text-xs text-[#C5C6C7] italic">
                    “Clients need to log in and view or download past PDF invoices.”
                  </blockquote>
                </div>

                {/* Right Stacked Cards: Vague wording + Still missing */}
                <div className="lg:col-span-5 flex flex-col gap-5">
                  <div className="rounded-xl bg-[#0B0C10]/70 border border-[#D1B17A]/50 p-5 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D1B17A]">
                      <Clock className="w-4 h-4" />
                      <span>Vague wording</span>
                    </div>
                    <p className="text-sm font-semibold text-white">
                      “Fast dashboard with modern reporting”
                    </p>
                    <p className="text-xs text-[#C5C6C7] leading-relaxed">
                      Needs concrete numbers and formats: which KPIs, CSV/PDF export types, and
                      target load times?
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#0B0C10]/70 border border-[#E27D7D]/50 p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E27D7D]">
                        <AlertCircle className="w-4 h-4" />
                        <span>Still missing</span>
                      </div>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#E27D7D]/15 text-[#E27D7D] border border-[#E27D7D]/30">
                        To be confirmed
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white">
                      Payment provider &amp; launch date
                    </p>
                    <p className="text-xs text-[#C5C6C7] leading-relaxed">
                      No billing gateway (Stripe, Paddle) or target release date was mentioned.
                    </p>
                  </div>
                </div>
              </div>

              {/* Subtle Status Footer */}
              <div className="px-5 py-3 bg-[#0B0C10]/90 border-t border-white/10 flex items-center justify-between text-xs text-[#C5C6C7]/80">
                <span className="inline-flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#66FCF1]" />
                  No-Guess Mode on — gaps stay flagged until confirmed
                </span>
                <span className="hidden sm:inline text-[#45A29E] font-medium">
                  1 confirmed · 1 vague · 1 missing
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#66FCF1]">
                What It Does
              </p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Built for Clarity Before Code Begins
              </h2>
              <p className="mt-3 text-base text-[#C5C6C7]">
                Eight practical checks to audit discovery notes before you quote or commit to a
                timeline.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {features.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="p-5 rounded-xl bg-[#131A22] border border-white/10 hover:border-[#45A29E]/50 transition-colors space-y-3"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[#66FCF1]/10 border border-[#66FCF1]/25 flex items-center justify-center text-[#66FCF1]">
                      <Icon className="w-5 h-5" strokeWidth={1.8} />
                    </div>
                    <h3 className="text-base font-semibold text-white">{feat.title}</h3>
                    <p className="text-sm text-[#C5C6C7] leading-relaxed">{feat.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#131A22] border-y border-white/10"
        >
          <div className="max-w-6xl mx-auto">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#66FCF1]">
                Workflow
              </p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-white">
                How BriefReady Works
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {steps.map((item) => (
                <div key={item.step} className="border-t border-[#45A29E]/50 pt-5 space-y-2">
                  <span className="text-xs font-semibold tracking-wider text-[#66FCF1]">
                    STEP {item.step}
                  </span>
                  <h3 className="text-lg font-semibold text-white">{item.title}</h3>
                  <p className="text-sm text-[#C5C6C7] leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits & About Section */}
        <section id="about" className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#66FCF1]">
                Why BriefReady
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Stop Building on Unverified Assumptions
              </h2>
              <p className="text-base text-[#C5C6C7] leading-relaxed">
                Most project delays start in the first email thread. BriefReady gives freelancers,
                agencies, and small product teams a grounded way to verify scope before writing a
                single line of code.
              </p>
              <div className="pt-2">
                <Link to="/login">
                  <Button variant="cyan">
                    Start Free
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {benefits.map((benefit) => (
                <div
                  key={benefit}
                  className="flex items-start gap-3 p-4 rounded-xl bg-[#131A22] border border-white/10"
                >
                  <CheckCircle2 className="w-5 h-5 text-[#66FCF1] shrink-0 mt-0.5" />
                  <span className="text-sm font-medium text-white">{benefit}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#131A22] border-t border-white/10 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-md">
            <Logo size="sm" dark />
            <p className="text-xs text-[#C5C6C7]/80 leading-relaxed">
              Turn messy client notes into evidence-backed project briefs with No-Guess Mode.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#C5C6C7]">
            <a href="#home" className="hover:text-white">
              Home
            </a>
            <a href="#features" className="hover:text-white">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white">
              How It Works
            </a>
            <Link to="/login" className="hover:text-[#66FCF1]">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
