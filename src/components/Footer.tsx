import React from 'react';
import { Zap, ExternalLink, ArrowUpRight } from 'lucide-react';

export type TabType = 'generator' | 'jobs' | 'profile' | 'ats' | 'tracker' | string;

interface FooterProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenMembershipModal: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  activeTab,
  setActiveTab,
  onOpenMembershipModal
}) => {
  const navigateTo = (tab: string) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fastLinks = [
    { id: 'generator', label: '1-Click Tailor Studio' },
    { id: 'jobs', label: 'Direct Careers & Agencies' },
    { id: 'profile', label: 'Master Profile Vault' },
    { id: 'ats', label: 'ATS Keyword Audit' },
    { id: 'tracker', label: 'Application Tracker' },
    { id: 'account', label: 'Account Details' }
  ];

  return (
    <footer className="mt-16 sm:mt-24 bg-[#0B1120] text-slate-300 border-t border-slate-800/80 pb-24 md:pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-10 border-b border-slate-800/80">
          {/* Brand Summary */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                <Zap className="w-4 h-4 fill-current" />
              </span>
              <span className="font-display text-lg font-extrabold tracking-tight text-white">
                Zap<span className="text-blue-400">Apply</span>
              </span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Precision ATS resume tailoring, verified experience timelines, direct employer career matching, and specialist recruiter outreach in one workspace.
            </p>
          </div>

          {/* Fast Links */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-display text-sm font-semibold text-white">
              Fast links
            </h4>
            <ul className="space-y-1">
              {fastLinks.map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => navigateTo(link.id)}
                    className={`min-h-[38px] inline-flex items-center text-sm transition-colors cursor-pointer ${
                      activeTab === link.id
                        ? 'text-blue-400 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Membership Scheme */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-display text-sm font-semibold text-white">
              Membership plans
            </h4>
            <ul className="space-y-1">
              <li>
                <button
                  type="button"
                  onClick={onOpenMembershipModal}
                  className="min-h-[38px] inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <span>Silver Mode</span>
                  <span className="text-slate-600">·</span>
                  <span className="font-mono tabular-nums text-slate-300">Free</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenMembershipModal}
                  className="min-h-[38px] inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <span>Gold Member</span>
                  <span className="text-slate-600">·</span>
                  <span className="font-mono tabular-nums text-amber-400">£4.99/mo</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenMembershipModal}
                  className="min-h-[38px] inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <span>Platinum VIP</span>
                  <span className="text-slate-600">·</span>
                  <span className="font-mono tabular-nums text-purple-300">£9.99/mo</span>
                </button>
              </li>
            </ul>
          </div>

          {/* Direct Job Portals */}
          <div className="lg:col-span-2 space-y-3">
            <h4 className="font-display text-sm font-semibold text-white">
              Career portals
            </h4>
            <ul className="space-y-1">
              <li>
                <a
                  href="https://www.linkedin.com/jobs"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
                >
                  <span>LinkedIn Jobs</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
                </a>
              </li>
              <li>
                <a
                  href="https://uk.indeed.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
                >
                  <span>Indeed UK</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
                </a>
              </li>
              <li>
                <a
                  href="https://ekenedilichukwu.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors"
                >
                  <span>Portfolio</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Attribution */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-slate-400 text-center sm:text-left">
          <p>
            Copyright &copy; 2026{' '}
            <a
              href="https://ekenedilichukwu.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-blue-400 hover:text-blue-300 underline-offset-4 hover:underline transition-colors"
            >
              developerekene
            </a>
            . All rights reserved.
          </p>

          <p className="text-slate-400">
            Built and deployed completely with Google AI Studio
          </p>
        </div>
      </div>
    </footer>
  );
};
