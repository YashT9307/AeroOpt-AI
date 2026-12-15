
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Menu,
  X,
  Plane,
  Users,
  Wrench,
  Package,
  BarChart3,
  ShieldCheck,
  BrainCircuit,
  Activity,
  Database,
  ChevronRight,
  Smartphone,
  LockKeyhole,
} from 'lucide-react';

const features = [
  {
    icon: Plane,
    title: 'Fleet Management',
    description:
      'Manage aircraft information, availability and fleet operations from one centralized platform.',
    tag: 'AIRCRAFT OPERATIONS',
  },
  {
    icon: Users,
    title: 'Crew Management',
    description:
      'Organize crew records and get a clearer view of workforce availability and operational data.',
    tag: 'CREW OPERATIONS',
  },
  {
    icon: Wrench,
    title: 'Maintenance Management',
    description:
      'Track maintenance activities, schedules and delays to support better operational planning.',
    tag: 'MAINTENANCE',
  },
  {
    icon: Package,
    title: 'Inventory Management',
    description:
      'Monitor inventory quantities, allocations and low-stock conditions across your resources.',
    tag: 'RESOURCE CONTROL',
  },
  {
    icon: BarChart3,
    title: 'Analytics & Insights',
    description:
      'Bring operational information together through dashboards, summaries and analytics.',
    tag: 'DATA INTELLIGENCE',
  },
  {
    icon: ShieldCheck,
    title: 'Governance & Audit',
    description:
      'Support controlled workflows with role-based access, approval processes and audit records.',
    tag: 'SECURITY & CONTROL',
  },
];

const capabilities = [
  {
    icon: BrainCircuit,
    title: 'Intelligent Alerts',
    description:
      'Bring critical, warning and informational system alerts into one notification center.',
  },
  {
    icon: Database,
    title: 'Data Visibility',
    description:
      'Keep operational records organized and make important resource information easier to review.',
  },
  {
    icon: LockKeyhole,
    title: 'Role-Based Governance',
    description:
      'Separate access by role and support independent review for controlled changes.',
  },
];

export default function Landing() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <div className="min-h-screen overflow-hidden bg-[#030b18] text-white">
      {/* Navigation */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#030b18]/85 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <a
            href="#home"
            className="flex items-center gap-3"
            onClick={closeMenu}
          >
            <img
              src="/aeroopt-logo.webp"
              alt="AeroOpt AI logo"
              className="h-10 w-10 rounded-lg object-contain"
            />
            <div>
              <p className="text-lg font-black tracking-[0.16em]">
                AEROOPT <span className="text-cyan-400">AI</span>
              </p>
              <p className="text-[9px] tracking-[0.28em] text-slate-400">
                AVIATION INTELLIGENCE
              </p>
            </div>
          </a>

          <div className="hidden items-center gap-8 md:flex">
            <a href="#about" className="text-sm text-slate-300 transition hover:text-cyan-300">
              About
            </a>
            <a href="#features" className="text-sm text-slate-300 transition hover:text-cyan-300">
              Platform
            </a>
            <a href="#intelligence" className="text-sm text-slate-300 transition hover:text-cyan-300">
              Intelligence
            </a>
            <a href="#mobile" className="text-sm text-slate-300 transition hover:text-cyan-300">
              Mobile
            </a>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/login"
              className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/5"
            >
              Login
            </Link>
            <Link
              to="/login"
              className="group flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-bold text-[#03101d] transition hover:bg-cyan-300"
            >
              Get Started
              <ArrowRight size={16} className="transition group-hover:translate-x-1" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="rounded-lg border border-white/10 p-2 text-slate-200 md:hidden"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </nav>

        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-[#071526] px-5 py-5 md:hidden">
            <div className="flex flex-col gap-4">
              <a href="#about" onClick={closeMenu} className="text-sm text-slate-300">
                About
              </a>
              <a href="#features" onClick={closeMenu} className="text-sm text-slate-300">
                Platform
              </a>
              <a href="#intelligence" onClick={closeMenu} className="text-sm text-slate-300">
                Intelligence
              </a>
              <a href="#mobile" onClick={closeMenu} className="text-sm text-slate-300">
                Mobile
              </a>
              <Link
                to="/login"
                onClick={closeMenu}
                className="rounded-lg bg-cyan-500 px-4 py-3 text-center text-sm font-bold text-[#03101d]"
              >
                Login / Get Started
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <main>
        <section
          id="home"
          className="relative flex min-h-[760px] items-center overflow-hidden pt-24"
        >
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url('/fighter-jet-bg.jpg')" }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#030b18] via-[#030b18]/90 to-[#030b18]/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#030b18] via-transparent to-[#030b18]/30" />

          <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-12 px-5 py-24 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
            <div>
              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-4 py-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400" />
                <span className="text-[10px] font-bold tracking-[0.22em] text-cyan-200">
                  NEXT-GENERATION AVIATION OPERATIONS
                </span>
              </div>

              <h1 className="max-w-3xl text-5xl font-black leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">
                Intelligent
                <span className="block text-cyan-400">Aviation.</span>
                Optimized
                <span className="block">Operations.</span>
              </h1>

              <p className="mt-7 max-w-xl text-base leading-8 text-slate-300 sm:text-lg">
                A unified aviation operations platform to bring fleet,
                crew, maintenance, inventory and operational intelligence
                together.
              </p>

              <div className="mt-9 flex flex-col gap-4 sm:flex-row">
                <Link
                  to="/login"
                  className="group inline-flex items-center justify-center gap-3 rounded-lg bg-cyan-500 px-7 py-4 font-bold text-[#03101d] transition hover:bg-cyan-300"
                >
                  Explore the Platform
                  <ArrowRight size={18} className="transition group-hover:translate-x-1" />
                </Link>

                <a
                  href="#features"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/5 px-7 py-4 font-semibold text-white backdrop-blur transition hover:border-cyan-400/50 hover:bg-white/10"
                >
                  Discover Capabilities
                  <ChevronRight size={18} />
                </a>
              </div>

              <div className="mt-12 flex flex-wrap gap-x-8 gap-y-4 border-t border-white/10 pt-7">
                <div>
                  <p className="text-sm font-bold text-white">Unified</p>
                  <p className="mt-1 text-xs text-slate-400">Operations view</p>
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Intelligent</p>
                  <p className="mt-1 text-xs text-slate-400">Alert monitoring</p>
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Governed</p>
                  <p className="mt-1 text-xs text-slate-400">Controlled workflows</p>
                </div>
              </div>
            </div>

            <div className="hidden lg:block">
              <div className="ml-auto max-w-md rounded-2xl border border-cyan-300/20 bg-[#071526]/75 p-6 shadow-2xl shadow-cyan-950/30 backdrop-blur-xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-5">
                  <div>
                    <p className="text-xs font-bold tracking-[0.2em] text-cyan-300">
                      AEROOPT AI
                    </p>
                    <p className="mt-1 text-sm text-slate-300">
                      Operations overview
                    </p>
                  </div>
                  <Activity className="text-cyan-400" size={24} />
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    ['01', 'Fleet'],
                    ['02', 'Crew'],
                    ['03', 'Maintenance'],
                    ['04', 'Inventory'],
                  ].map(([number, label]) => (
                    <div
                      key={number}
                      className="rounded-xl border border-white/10 bg-white/[0.04] p-4"
                    >
                      <p className="text-xs font-bold text-cyan-400">{number}</p>
                      <p className="mt-3 text-sm font-semibold text-white">{label}</p>
                      <p className="mt-1 text-[10px] text-slate-500">Operational module</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.06] p-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={17} className="text-cyan-300" />
                    <p className="text-xs font-semibold text-cyan-100">
                      Secure operational environment
                    </p>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-400">
                    Role-based access, audit visibility and controlled
                    operational workflows.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* About */}
        <section id="about" className="relative px-5 py-24 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-bold tracking-[0.25em] text-cyan-400">
                ABOUT AEROOPT AI
              </p>
              <h2 className="mt-5 text-3xl font-black leading-tight sm:text-5xl">
                One platform.
                <span className="block text-cyan-400">Connected operations.</span>
              </h2>
            </div>

            <div>
              <p className="text-base leading-8 text-slate-300">
                AeroOpt AI brings essential aviation resource and operational
                information into a centralized digital environment. It helps
                teams view aircraft, crew, maintenance and inventory records
                while supporting analytics, alerts and governance workflows.
              </p>
              <p className="mt-5 text-sm leading-7 text-slate-400">
                Built around operational visibility and structured information,
                the platform provides a connected workspace for managing
                aviation operations.
              </p>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-y border-white/5 bg-[#071526] px-5 py-24 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-[0.25em] text-cyan-400">
                THE PLATFORM
              </p>
              <h2 className="mt-5 text-3xl font-black sm:text-5xl">
                Everything connected.
                <span className="block text-slate-400">Operations in focus.</span>
              </h2>
              <p className="mt-5 leading-7 text-slate-400">
                Explore the core modules that bring aviation resources and
                operational information together.
              </p>
            </div>

            <div className="mt-14 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {features.map((feature, index) => {
                const Icon = feature.icon;

                return (
                  <article
                    key={feature.title}
                    className="group rounded-2xl border border-white/10 bg-[#0a1c30] p-7 transition duration-300 hover:-translate-y-1 hover:border-cyan-400/40 hover:bg-[#0d233a]"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
                        <Icon size={23} />
                      </div>
                      <span className="text-xs font-bold text-slate-600">
                        0{index + 1}
                      </span>
                    </div>

                    <p className="mt-7 text-[9px] font-bold tracking-[0.2em] text-cyan-400">
                      {feature.tag}
                    </p>
                    <h3 className="mt-3 text-xl font-bold text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-3 text-sm leading-7 text-slate-400">
                      {feature.description}
                    </p>
                    <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-cyan-300">
                      Platform capability
                      <ArrowRight size={14} className="transition group-hover:translate-x-1" />
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Intelligence */}
        <section id="intelligence" className="px-5 py-24 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
              <div>
                <p className="text-xs font-bold tracking-[0.25em] text-cyan-400">
                  OPERATIONAL INTELLIGENCE
                </p>
                <h2 className="mt-5 text-3xl font-black leading-tight sm:text-5xl">
                  More visibility.
                  <span className="block text-cyan-400">Better awareness.</span>
                </h2>
                <p className="mt-6 leading-8 text-slate-400">
                  Make operational information easier to monitor with
                  centralized alerts, structured data and governance
                  capabilities.
                </p>
              </div>

              <div className="space-y-4">
                {capabilities.map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.title}
                      className="flex gap-5 rounded-xl border border-white/10 bg-[#08182a] p-5 sm:p-6"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                        <Icon size={22} />
                      </div>
                      <div>
                        <h3 className="font-bold text-white">{item.title}</h3>
                        <p className="mt-2 text-sm leading-6 text-slate-400">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Mobile */}
        <section id="mobile" className="border-y border-white/5 bg-[#071526] px-5 py-24 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-2 lg:items-center">
            <div className="relative overflow-hidden rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-[#102c46] to-[#06111f] p-10">
              <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />
              <div className="relative mx-auto flex max-w-xs flex-col items-center rounded-[2rem] border border-white/20 bg-[#030b18] p-5 shadow-2xl">
                <div className="mb-8 h-1 w-16 rounded-full bg-slate-600" />
                <img
                  src="/aeroopt-logo.webp"
                  alt="AeroOpt AI"
                  className="h-16 w-16 object-contain"
                />
                <p className="mt-4 text-lg font-black tracking-widest">
                  AEROOPT <span className="text-cyan-400">AI</span>
                </p>
                <p className="mt-2 text-center text-xs text-slate-400">
                  Aviation operations at your fingertips
                </p>
                <div className="mt-8 w-full space-y-3">
                  {['Fleet overview', 'Crew operations', 'Alerts & updates'].map((label) => (
                    <div
                      key={label}
                      className="rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-xs text-slate-300"
                    >
                      {label}
                    </div>
                  ))}
                </div>
                <p className="mb-3 mt-8 text-[9px] tracking-[0.2em] text-cyan-400">
                  MOBILE EXPERIENCE
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold tracking-[0.25em] text-cyan-400">
                MOBILE EXPERIENCE
              </p>
              <h2 className="mt-5 text-3xl font-black leading-tight sm:text-5xl">
                Aviation operations.
                <span className="block text-cyan-400">Designed for mobility.</span>
              </h2>
              <p className="mt-6 leading-8 text-slate-400">
                AeroOpt AI is being developed with a mobile application
                experience alongside its web platform, extending the
                product vision to Android devices.
              </p>
              <div className="mt-8 flex items-center gap-3 text-sm text-slate-300">
                <Smartphone className="text-cyan-400" size={22} />
                Android application experience
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-5 py-24 lg:px-8">
          <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#10304b] via-[#0a1c30] to-[#06111f] px-7 py-16 text-center sm:px-14">
            <div className="absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 rounded-full bg-cyan-400/10 blur-3xl" />
            <div className="relative">
              <p className="text-xs font-bold tracking-[0.25em] text-cyan-300">
                TAKE CONTROL OF YOUR OPERATIONS
              </p>
              <h2 className="mx-auto mt-5 max-w-3xl text-3xl font-black sm:text-5xl">
                The future of aviation operations starts here.
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-slate-400">
                Explore the AeroOpt AI platform and discover a connected
                approach to aviation resource management.
              </p>
              <Link
                to="/login"
                className="mt-9 inline-flex items-center gap-3 rounded-lg bg-cyan-500 px-8 py-4 font-bold text-[#03101d] transition hover:bg-cyan-300"
              >
                Access AeroOpt AI
                <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#020813] px-5 py-10 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <img
              src="/aeroopt-logo.webp"
              alt="AeroOpt AI logo"
              className="h-10 w-10 object-contain"
            />
            <div>
              <p className="font-black tracking-widest">
                AEROOPT <span className="text-cyan-400">AI</span>
              </p>
              <p className="text-[9px] tracking-[0.2em] text-slate-500">
                AVIATION INTELLIGENCE
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-xs text-slate-400">
            <a href="#about" className="transition hover:text-cyan-300">About</a>
            <a href="#features" className="transition hover:text-cyan-300">Platform</a>
            <a href="#intelligence" className="transition hover:text-cyan-300">Intelligence</a>
            <Link to="/login" className="transition hover:text-cyan-300">Login</Link>
          </div>

          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} AeroOpt AI. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
