import { useState } from 'react';
import { ArrowRight, CalendarDays, PieChart, Target, Wallet } from 'lucide-react';

interface AuthViewProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

const EDITORIAL_IMG = '/src/assets/images/clearline_desk_editorial_1797918456136.jpg';

export function AuthView({ onSignIn, signingIn, authError }: AuthViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      {/* Clean 3-zone header contract */}
      <header className="w-full max-w-6xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8 border-b border-[#E5E7EB]">
        <span className="font-display text-lg font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
          Clearline
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-[#475569]">
          <span className="whitespace-nowrap shrink-0">Monthly Ledger</span>
          <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
          <span className="whitespace-nowrap shrink-0">Renewals</span>
          <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
          <span className="whitespace-nowrap shrink-0">Savings Goals</span>
        </nav>
        <button
          type="button"
          onClick={() => void onSignIn()}
          disabled={signingIn}
          className="px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {signingIn ? 'Signing in...' : 'Sign in'}
        </button>
      </header>

      {/* Main split content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 md:px-10 py-10 md:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          {/* Left column: Value prop & Google sign-in */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-[#0F766E] mb-4">
              Personal Finance Ledger
            </p>
            <h1 className="font-display text-4xl md:text-[44px] font-semibold leading-[1.12] tracking-tight text-[#0F172A] text-balance mb-5">
              A clear view of every month, renewal, and savings goal.
            </h1>
            <p className="text-base text-[#475569] leading-relaxed max-w-xl mb-8">
              Log income and expenses by category, see where your budget actually goes,
              keep upcoming subscription renewals on one calendar strip, and measure
              steady progress toward what you are saving for.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-10">
              <button
                type="button"
                onClick={() => void onSignIn()}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0F172A] whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#ffffff"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {signingIn ? 'Connecting account...' : 'Continue with Google'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#64748B]">
                Private to your account. Saved securely in the cloud.
              </span>
            </div>

            {authError && (
              <div
                role="alert"
                className="mb-8 px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg max-w-xl"
              >
                {authError}
              </div>
            )}

            {/* Quiet unboxed feature summary row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-[#E5E7EB]">
              <div>
                <PieChart className="w-4 h-4 text-[#0F172A] mb-2" />
                <h2 className="text-sm font-semibold text-[#0F172A] mb-1">
                  Category Breakdowns
                </h2>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Clean charts comparing monthly income, expenses, and category caps.
                </p>
              </div>
              <div>
                <CalendarDays className="w-4 h-4 text-[#0F172A] mb-2" />
                <h2 className="text-sm font-semibold text-[#0F172A] mb-1">
                  Renewal Calendar Strip
                </h2>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Spot upcoming subscription bills early and record payments in one click.
                </p>
              </div>
              <div>
                <Target className="w-4 h-4 text-[#0F172A] mb-2" />
                <h2 className="text-sm font-semibold text-[#0F172A] mb-1">
                  Savings Progress
                </h2>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Track balances, target dates, and suggested monthly contributions.
                </p>
              </div>
            </div>
          </div>

          {/* Right column: Editorial photograph */}
          <div className="lg:col-span-5 flex">
            <div className="w-full min-h-[360px] lg:min-h-[520px] rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#E8ECF0] relative">
              {!imgFailed ? (
                <img
                  src={EDITORIAL_IMG}
                  alt="Minimalist desk with a linen-bound ledger notebook, brushed steel pen, and ceramic cup in calm morning light"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#EEF2F6] to-[#DDE3EA]">
                  <Wallet className="w-10 h-10 text-[#334155] mb-3" />
                  <p className="font-display text-lg font-semibold text-[#0F172A]">
                    Clearline Ledger
                  </p>
                  <p className="text-xs text-[#475569] mt-1">
                    Quiet clarity for monthly budgeting
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F172A]/75 via-[#0F172A]/30 to-transparent p-6">
                <p className="text-sm font-medium text-white">
                  Built for calm monthly check-ins
                </p>
                <p className="text-xs text-white/80 mt-0.5">
                  Transactions · Recurring bills · Savings targets
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
