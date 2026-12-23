import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Menu,
  X,
  Plane,
  Users,
  Wrench,
  Package,
  BarChart3,
  ShieldCheck,
  Activity,
  Bell,
  Download,
  ArrowRight,
  CheckCircle2,
  Settings,
  LayoutDashboard,
  ChevronDown,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
}

const features = [
  {
    icon: Plane,
    title: 'Fleet',
    subtitle: 'Management',
    description: 'Track and manage your aircraft.',
  },
  {
    icon: Users,
    title: 'Crew',
    subtitle: 'Management',
    description: 'Organize and monitor your crew.',
  },
  {
    icon: Wrench,
    title: 'Maintenance',
    subtitle: 'Management',
    description: 'Plan and track maintenance.',
  },
  {
    icon: Package,
    title: 'Inventory',
    subtitle: 'Management',
    description: 'Monitor resources and stock.',
  },
  {
    icon: BarChart3,
    title: 'Analytics &',
    subtitle: 'Insights',
    description: 'Turn data into actionable insights.',
  },
  {
    icon: ShieldCheck,
    title: 'Governance &',
    subtitle: 'Audit',
    description: 'Ensure compliance and control.',
  },
];

const dashboardMenu = [
  { icon: LayoutDashboard, label: 'Dashboard' },
  { icon: Plane, label: 'Fleet' },
  { icon: Users, label: 'Crew' },
  { icon: Wrench, label: 'Maintenance' },
  { icon: Package, label: 'Inventory' },
  { icon: BarChart3, label: 'Analytics' },
  { icon: Settings, label: 'Settings' },
];

function Landing() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [installMessage, setInstallMessage] = useState('');

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;

    setIsInstalled(standalone);

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setShowInstallHelp(false);
      setInstallMessage('AeroOpt AI has been installed successfully.');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (isInstalled) {
      setInstallMessage('AeroOpt AI is already installed on this device.');
      setShowInstallHelp(true);
      return;
    }

    if (installPrompt) {
      try {
        await installPrompt.prompt();
        const choice = await installPrompt.userChoice;

        setInstallMessage(
          choice.outcome === 'accepted'
            ? 'AeroOpt AI installation was accepted.'
            : 'Installation was cancelled. You can install it later.',
        );

        setInstallPrompt(null);
      } catch {
        setShowInstallHelp(true);
      }

      return;
    }

    setShowInstallHelp(true);
  };

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <div className="min-h-screen overflow-hidden bg-[#020b18] text-white">
      {/* HEADER */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-cyan-400/20 bg-[#020b18]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[64px] max-w-[1500px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <a href="#home" className="flex items-center gap-3">
            <img
              src="/aeroopt-logo.webp"
              alt="AeroOpt AI"
              className="h-10 w-auto object-contain"
            />
            <div className="hidden sm:block">
              <p className="text-[17px] font-black tracking-wider">
                AEROOPT <span className="text-cyan-400">AI</span>
              </p>
              <p className="text-[8px] font-semibold tracking-[0.25em] text-slate-400">
                AVIATION INTELLIGENCE
              </p>
            </div>
          </a>

          <nav className="hidden items-center gap-8 lg:flex">
            <a href="#about" className="flex items-center gap-1 text-xs font-semibold text-slate-200 hover:text-cyan-300">
              About <ChevronDown size={12} />
            </a>
            <a href="#platform" className="flex items-center gap-1 text-xs font-semibold text-slate-200 hover:text-cyan-300">
              Platform <ChevronDown size={12} />
            </a>
            <a href="#intelligence" className="flex items-center gap-1 text-xs font-semibold text-slate-200 hover:text-cyan-300">
              Intelligence <ChevronDown size={12} />
            </a>
            <a href="#mobile" className="text-xs font-semibold text-slate-200 hover:text-cyan-300">
              Mobile
            </a>
          </nav>

          <div className="hidden items-center gap-3 sm:flex">
            <button
              onClick={handleInstall}
              className="flex items-center gap-2 rounded-full border border-cyan-400/70 px-4 py-2 text-[11px] font-bold transition hover:bg-cyan-400/10"
            >
              <Download size={14} />
              {isInstalled ? 'Installed' : 'Install App'}
            </button>

            <Link
              to="/login"
              className="rounded-full border border-slate-500 px-4 py-2 text-[11px] font-bold transition hover:border-cyan-400 hover:text-cyan-300"
            >
              Login
            </Link>

            <Link
              to="/apply-organisation"
              className="flex items-center gap-1 rounded-full bg-cyan-400 px-4 py-2 text-[11px] font-black text-[#02101c] transition hover:bg-cyan-300"
            >
              Get Started <ArrowRight size={13} />
            </Link>
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg border border-slate-700 p-2 sm:hidden"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-cyan-400/20 bg-[#061426] p-5 sm:hidden">
            <nav className="flex flex-col gap-5">
              <a href="#about" onClick={closeMenu}>About</a>
              <a href="#platform" onClick={closeMenu}>Platform</a>
              <a href="#intelligence" onClick={closeMenu}>Intelligence</a>
              <a href="#mobile" onClick={closeMenu}>Mobile</a>

              <button
                onClick={() => {
                  closeMenu();
                  void handleInstall();
                }}
                className="rounded-lg border border-cyan-400 py-3 font-bold text-cyan-300"
              >
                <Download className="mr-2 inline" size={16} />
                Install App
              </button>

              <Link to="/login" onClick={closeMenu} className="rounded-lg border border-slate-600 py-3 text-center">
                Login
              </Link>

              <Link to="/apply-organisation" onClick={closeMenu} className="rounded-lg bg-cyan-400 py-3 text-center font-bold text-slate-950">
                Get Started
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main className="pt-[64px]">
        {/* HERO — hero-aircraft.jpg */}
        <section
          id="home"
          className="relative min-h-[390px] overflow-hidden border-b border-cyan-400/25 sm:min-h-[430px] lg:min-h-[390px]"
        >
          <div className="absolute inset-0">
            <img
              src="/hero-aircraft.jpg"
              alt="Military aircraft in flight"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#020b18] via-[#020b18]/80 to-[#020b18]/20" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#020b18]/90 via-transparent to-[#020b18]/20" />
          </div>

          <div className="relative mx-auto grid min-h-[390px] max-w-[1500px] items-center gap-8 px-6 py-12 sm:px-10 lg:grid-cols-[1fr_0.85fr_0.85fr] lg:gap-4 lg:px-12">
            <div className="relative z-10 max-w-[470px]">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-[#04243a]/80 px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-cyan-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Next-Gen Aviation Operations
              </div>

              <h1 className="text-[42px] font-black leading-[0.98] tracking-tight sm:text-6xl lg:text-[50px] xl:text-[60px]">
                Intelligent
                <br />
                Aviation.
                <br />
                <span className="text-cyan-400">Optimized</span>
                <br />
                Operations.
              </h1>

              <p className="mt-4 max-w-[390px] text-xs leading-5 text-slate-200 sm:text-sm">
                A unified platform to manage your fleet, crew, maintenance,
                inventory and operational intelligence.
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  onClick={handleInstall}
                  className="flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-xs font-black text-[#02101c] shadow-lg shadow-cyan-400/30 transition hover:-translate-y-1 hover:bg-cyan-300"
                >
                  <Download size={16} />
                  {isInstalled ? 'Installed' : 'Install App'}
                  <ArrowRight size={14} />
                </button>

                <Link
                  to="/login"
                  className="flex items-center gap-2 rounded-xl border border-cyan-400 px-6 py-3 text-xs font-bold transition hover:bg-cyan-400/10"
                >
                  Login <ArrowRight size={14} />
                </Link>
              </div>

              <div className="mt-4 flex flex-wrap gap-4 text-[10px] font-medium text-slate-200">
                {['Works Offline', 'Install Like an App', 'Secure & Reliable'].map((item) => (
                  <span key={item} className="flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-cyan-400" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="hidden lg:block" />

            {/* Hero operations card */}
            <div className="relative z-10 hidden lg:block">
              <div className="rounded-2xl border border-cyan-400/70 bg-[#05213a]/90 p-4 shadow-[0_0_35px_rgba(0,190,255,0.3)] backdrop-blur-xl">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-black">
                      AEROOPT <span className="text-cyan-400">AI</span>
                    </h2>
                    <p className="text-xs text-slate-200">Operations Overview</p>
                  </div>
                  <Activity className="text-cyan-400" size={25} />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { icon: Plane, label: 'Fleet', sub: 'Management' },
                    { icon: Users, label: 'Crew', sub: 'Management' },
                    { icon: Wrench, label: 'Maintenance', sub: '' },
                    { icon: Package, label: 'Inventory', sub: '' },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex min-h-[74px] flex-col items-center justify-center rounded-xl border border-cyan-400/30 bg-[#0b3454]/80 p-3"
                    >
                      <item.icon size={25} className="mb-1.5 text-cyan-400" />
                      <p className="text-[11px] font-bold">{item.label}</p>
                      {item.sub && <p className="text-[10px]">{item.sub}</p>}
                    </div>
                  ))}
                </div>

                <div className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-cyan-400/20 bg-[#07304c] p-3 text-[10px] font-bold text-cyan-300">
                  <ShieldCheck size={19} />
                  Secure Operational Environment
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ABOUT — airport-background.jpg */}
        <section id="about" className="border-b border-cyan-400/25">
          <div className="mx-auto grid max-w-[1500px] lg:grid-cols-2">
            <div className="relative min-h-[190px] overflow-hidden sm:min-h-[230px]">
              <img
                src="/airport-background.jpg"
                alt="Airport and aviation operations"
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#03152a]/15 to-[#020b18]" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#020b18]/35 to-transparent" />
            </div>

            <div className="flex flex-col justify-center border-l border-cyan-400/70 px-8 py-9 sm:px-10 lg:px-12">
              <p className="text-xs font-black uppercase tracking-wider text-cyan-400">
                About AeroOpt AI
              </p>
              <h2 className="mt-2 text-3xl font-black leading-tight sm:text-4xl">
                One Platform.
                <br />
                <span className="text-cyan-400">Connected</span> Operations.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-6 text-slate-300">
                AeroOpt AI brings essential aviation resource and operational
                information into a centralized digital environment, helping
                teams manage operations with greater visibility and control.
              </p>
            </div>
          </div>
        </section>

        {/* PLATFORM */}
        <section id="platform" className="relative px-5 py-7 sm:px-8 lg:px-10">
          <div className="pointer-events-none absolute -left-32 top-0 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />

          <div className="relative mx-auto max-w-[1500px]">
            <div className="text-center">
              <p className="text-xs font-black uppercase tracking-wider text-cyan-400">
                The Platform
              </p>
              <h2 className="mt-1 text-3xl font-black sm:text-4xl">
                Everything <span className="text-cyan-400">Connected.</span>
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                Explore the core modules that bring aviation resources together.
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {features.map((feature) => (
                <div
                  key={feature.title}
                  className="group flex min-h-[138px] flex-col items-center justify-center rounded-xl border border-cyan-400/70 bg-gradient-to-b from-[#0b2b48] to-[#041426] px-3 py-4 text-center shadow-[inset_0_0_20px_rgba(0,180,255,0.04)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_0_22px_rgba(0,190,255,0.2)]"
                >
                  <feature.icon
                    size={29}
                    className="mb-3 text-cyan-400 transition group-hover:scale-110"
                  />
                  <h3 className="text-xs font-black leading-4">
                    {feature.title}
                    <br />
                    {feature.subtitle}
                  </h3>
                  <p className="mt-2 text-[10px] leading-4 text-slate-300">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* INTELLIGENCE + MOBILE */}
        <section id="intelligence" className="px-4 pb-6 pt-3 sm:px-6 lg:px-8">
          <div className="mx-auto grid max-w-[1500px] gap-3 lg:grid-cols-[2fr_1fr]">
            {/* Intelligence panel */}
            <div className="grid overflow-hidden rounded-2xl border border-cyan-400/60 bg-gradient-to-br from-[#06213a] to-[#020e1d] p-5 shadow-[0_0_20px_rgba(0,150,255,0.08)] md:grid-cols-[0.75fr_1.25fr] md:gap-4">
              <div className="flex flex-col justify-center">
                <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-cyan-400">
                  <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                  Operational Intelligence
                </p>
                <h2 className="mt-3 text-3xl font-black leading-tight">
                  More Visibility.
                  <br />
                  Better <span className="text-cyan-400">Decisions.</span>
                </h2>
                <p className="mt-3 text-xs leading-5 text-slate-300">
                  Get real-time insights, intelligent alerts and complete
                  operational control.
                </p>

                <div className="mt-5 space-y-2.5">
                  {[
                    'Real-time Alerts & Notifications',
                    'Multi-Organisation Support',
                    'Role-Based Access',
                    'Audit Trails & Compliance',
                  ].map((item) => (
                    <div key={item} className="flex items-center gap-2 text-[11px] text-slate-200">
                      <CheckCircle2 size={16} className="shrink-0 text-cyan-400" />
                      {item}
                    </div>
                  ))}
                </div>

                <Link
                  to="/login"
                  className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-cyan-400 px-5 py-2.5 text-[11px] font-black text-[#02101c] transition hover:bg-cyan-300"
                >
                  Explore Dashboard <ArrowRight size={14} />
                </Link>
              </div>

              {/* Dashboard UI preview */}
              <div className="mt-6 min-w-0 overflow-hidden rounded-xl border border-cyan-400/30 bg-[#031326] p-2 md:mt-0">
                <div className="flex min-h-[240px]">
                  <aside className="hidden w-[76px] shrink-0 border-r border-cyan-400/15 p-2 sm:block">
                    <div className="mb-4 flex items-center justify-center">
                      <img
                        src="/aeroopt-logo.webp"
                        alt="AeroOpt AI"
                        className="h-7 w-auto object-contain"
                      />
                    </div>

                    {dashboardMenu.map((item, index) => (
                      <div
                        key={item.label}
                        className={`mb-2 flex flex-col items-center gap-1 rounded-md py-2 text-[8px] ${
                          index === 0
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : 'text-slate-400'
                        }`}
                      >
                        <item.icon size={13} />
                        {item.label}
                      </div>
                    ))}
                  </aside>

                  <div className="min-w-0 flex-1 p-2 sm:p-3">
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'Total Aircraft', value: '24', change: 'Overview' },
                        { label: 'Active Crew', value: '312', change: 'Overview' },
                        { label: 'Maintenance Due', value: '08', change: 'Attention' },
                      ].map((item) => (
                        <div key={item.label} className="rounded-lg border border-cyan-400/20 bg-[#0a2944] p-2">
                          <p className="text-[8px] text-slate-300">{item.label}</p>
                          <div className="mt-1 flex items-end justify-between gap-1">
                            <p className="text-xl font-black">{item.value}</p>
                            <span className="text-[7px] text-emerald-400">{item.change}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="relative mt-2 h-[115px] overflow-hidden rounded-lg border border-cyan-400/15 bg-[radial-gradient(ellipse_at_center,_#0b4262,_#06172c_70%)] p-2">
                      <div className="absolute inset-0 opacity-40">
                        <svg viewBox="0 0 500 150" className="h-full w-full" preserveAspectRatio="none">
                          <path d="M0 75 Q70 5 130 65 T250 65 T370 55 T500 75" fill="none" stroke="#22d3ee" strokeWidth="1" />
                          <path d="M0 100 Q90 25 180 100 T340 90 T500 100" fill="none" stroke="#22d3ee" strokeWidth="0.7" />
                          <path d="M20 10 L80 140 M160 0 L210 150 M310 0 L270 150 M430 0 L380 150" stroke="#22d3ee" strokeWidth="0.5" />
                        </svg>
                      </div>
                      <div className="relative flex h-full items-center justify-around">
                        {[1, 2, 3, 4, 5].map((item) => (
                          <div key={item} className="h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_12px_4px_rgba(34,211,238,0.5)]" />
                        ))}
                      </div>
                      <span className="absolute bottom-2 left-3 text-[8px] font-bold text-cyan-200">
                        OPERATIONAL OVERVIEW
                      </span>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div className="rounded-lg border border-cyan-400/15 bg-[#0a2944] p-2">
                        <p className="text-[9px] font-bold">Fleet Status</p>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-10 w-10 rounded-full border-[5px] border-cyan-400 border-r-emerald-400 border-b-slate-600" />
                          <div className="space-y-1 text-[7px] text-slate-300">
                            <p>● Active</p>
                            <p>● Maintenance</p>
                            <p>● Grounded</p>
                          </div>
                        </div>
                      </div>
                      <div className="rounded-lg border border-cyan-400/15 bg-[#0a2944] p-2">
                        <p className="text-[9px] font-bold">Operational Alerts</p>
                        <div className="mt-2 space-y-2 text-[7px] text-slate-300">
                          <p className="text-red-400">● High Priority</p>
                          <p className="text-amber-400">● Medium Priority</p>
                          <p className="text-cyan-400">● Information</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <p className="mt-1 text-center text-[8px] text-slate-500">
                  Illustrative dashboard preview
                </p>
              </div>
            </div>

            {/* Mobile panel */}
            <div
              id="mobile"
              className="relative overflow-hidden rounded-2xl border border-cyan-400/60 bg-gradient-to-br from-[#07345a] via-[#06213c] to-[#020d1c] p-5"
            >
              <div className="absolute -right-10 top-5 h-48 w-48 rounded-full bg-cyan-400/15 blur-3xl" />

              <div className="relative z-10 flex h-full flex-col">
                <p className="text-[10px] font-black uppercase text-cyan-300">
                  Mobile Experience
                </p>
                <h2 className="mt-3 max-w-[230px] text-2xl font-black leading-tight">
                  Aviation Operations.
                  <br />
                  On the <span className="text-cyan-400">Go.</span>
                </h2>
                <p className="mt-3 max-w-[220px] text-[11px] leading-5 text-slate-200">
                  Install AeroOpt AI as a Progressive Web App and access your
                  operations anywhere, anytime.
                </p>

                <div className="mt-4 space-y-2 text-[10px] text-slate-200">
                  {['Add to Home Screen', 'Offline Access', 'Seamless Experience'].map((item) => (
                    <div key={item} className="flex items-center gap-2">
                      <CheckCircle2 size={15} className="text-cyan-400" />
                      {item}
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleInstall}
                  className="mt-auto inline-flex w-fit items-center gap-2 rounded-full bg-cyan-400 px-4 py-2.5 text-[10px] font-black text-[#02101c] transition hover:bg-cyan-300"
                >
                  <Download size={14} />
                  Install App Now <ArrowRight size={13} />
                </button>
              </div>

              {/* Phone mockup */}
              <div className="absolute -bottom-3 -right-3 hidden w-[115px] rotate-[8deg] rounded-[24px] border-[5px] border-slate-700 bg-[#020812] p-2 shadow-2xl shadow-cyan-400/30 sm:block">
                <div className="mx-auto mb-3 h-2 w-10 rounded-full bg-slate-700" />
                <img
                  src="/aeroopt-logo.webp"
                  alt="AeroOpt AI"
                  className="mx-auto h-7 w-auto object-contain"
                />
                <p className="mt-1 text-center text-[7px] font-black text-cyan-300">
                  AEROOPT AI
                </p>
                <div className="mt-4 space-y-2">
                  {[Plane, Users, Bell, BarChart3].map((Icon, index) => (
                    <div key={index} className="flex items-center gap-1 rounded-md border border-cyan-400/20 bg-[#0b2944] p-1.5">
                      <Icon size={11} className="text-cyan-400" />
                      <span className="text-[6px] text-slate-200">
                        {['Fleet', 'Crew', 'Alerts', 'Analytics'][index]}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mx-auto mt-3 h-1 w-8 rounded-full bg-slate-600" />
              </div>
            </div>
          </div>
        </section>

        {/* CTA — runway-background.jpg */}
        <section className="px-4 pb-8 sm:px-6 lg:px-8">
          <div className="relative mx-auto grid max-w-[1500px] overflow-hidden rounded-2xl border border-cyan-400/60 bg-gradient-to-r from-[#06213a] to-[#03101f] lg:grid-cols-[0.75fr_1.25fr]">
            <div className="relative min-h-[150px] overflow-hidden">
              <img
                src="/runway-background.jpg"
                alt="Airport runway"
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#03101f]" />
              <div className="absolute inset-0 bg-cyan-950/15" />
            </div>

            <div className="flex flex-col justify-center gap-5 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-cyan-300">
                  Take Control of Your Operations
                </p>
                <h2 className="mt-2 text-2xl font-black leading-tight sm:text-3xl">
                  The Future of Aviation
                  <br />
                  Operations Starts Here.
                </h2>
                <p className="mt-2 text-[11px] text-slate-300">
                  Join organisations managing their aviation resources with AeroOpt AI.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap gap-3">
                <button
                  onClick={handleInstall}
                  className="flex items-center gap-2 rounded-full bg-cyan-400 px-5 py-3 text-[10px] font-black text-[#02101c] hover:bg-cyan-300"
                >
                  Install App <ArrowRight size={13} />
                </button>
                <Link
                  to="/apply-organisation"
                  className="flex items-center gap-2 rounded-full border border-slate-400 px-5 py-3 text-[10px] font-bold hover:border-cyan-400 hover:text-cyan-300"
                >
                  Get Started <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-cyan-400/20 bg-[#020812] px-5 py-7 sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-[1500px] flex-col items-center justify-between gap-6 md:flex-row">
          <a href="#home" className="flex items-center gap-3">
            <img
              src="/aeroopt-logo.webp"
              alt="AeroOpt AI"
              className="h-9 w-auto object-contain"
            />
            <div>
              <p className="text-sm font-black tracking-wider">
                AEROOPT <span className="text-cyan-400">AI</span>
              </p>
              <p className="text-[7px] tracking-[0.2em] text-slate-500">
                AVIATION INTELLIGENCE
              </p>
            </div>
          </a>

          <nav className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-[10px] font-semibold text-slate-300">
            <a href="#about" className="hover:text-cyan-300">About</a>
            <a href="#platform" className="hover:text-cyan-300">Platform</a>
            <a href="#intelligence" className="hover:text-cyan-300">Intelligence</a>
            <a href="#mobile" className="hover:text-cyan-300">Mobile</a>
            <Link to="/apply-organisation" className="hover:text-cyan-300">
              Register Organisation
            </Link>
          </nav>

          <div className="text-[9px] text-slate-500">
            © {new Date().getFullYear()} AeroOpt AI. All rights reserved.
          </div>
        </div>
      </footer>

      {/* INSTALL HELP */}
      {showInstallHelp && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setShowInstallHelp(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-cyan-400/40 bg-[#07182a] p-7 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              onClick={() => setShowInstallHelp(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-2 text-slate-400 hover:text-white"
            >
              <X size={20} />
            </button>

            <div className="mb-4 inline-flex rounded-xl bg-cyan-400/10 p-3 text-cyan-300">
              <Download size={25} />
            </div>

            <h2 id="install-title" className="text-2xl font-black">
              Install AeroOpt AI
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-400">
              {installMessage ||
                'Follow the instructions for your device to add AeroOpt AI to your home screen.'}
            </p>

            {!isInstalled && (
              <div className="mt-6 space-y-3">
                <div className="rounded-xl border border-cyan-400/20 bg-[#0b2944] p-4">
                  <p className="font-bold text-cyan-300">Android — Chrome</p>
                  <p className="mt-2 text-xs leading-5 text-slate-300">
                    Open the browser menu and choose Install App or Add to Home Screen.
                  </p>
                </div>

                <div className="rounded-xl border border-cyan-400/20 bg-[#0b2944] p-4">
                  <p className="font-bold text-cyan-300">iPhone / iPad — Safari</p>
                  <p className="mt-2 text-xs leading-5 text-slate-300">
                    Tap Share, select Add to Home Screen, then tap Add.
                  </p>
                </div>

                <div className="rounded-xl border border-cyan-400/20 bg-[#0b2944] p-4">
                  <p className="font-bold text-cyan-300">Desktop — Chrome / Edge</p>
                  <p className="mt-2 text-xs leading-5 text-slate-300">
                    Use the install icon in the address bar or choose Install App in the browser menu.
                  </p>
                </div>
              </div>
            )}

            <button
              onClick={() => setShowInstallHelp(false)}
              className="mt-6 w-full rounded-xl bg-cyan-400 py-3 font-black text-[#02101c] hover:bg-cyan-300"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Landing;