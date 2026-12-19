import { useState } from 'react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import { LogOut, ShieldAlert } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { SCHOOL_LOGO_URL } from '../types/school';

const CAMPUS_HERO = '/src/assets/images/school_campus_hero_1797690806850.jpg';

export function SignInView({ errorMessage }: { errorMessage?: string | null }) {
  const [signingIn, setSigningIn] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [heroFailed, setHeroFailed] = useState(false);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setLocalError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      if (msg.includes('popup-closed-by-user')) {
        setLocalError('Sign-in popup was closed before completing.');
      } else if (msg.includes('popup-blocked')) {
        setLocalError('Browser blocked the sign-in popup. Please allow popups for this site.');
      } else {
        setLocalError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const displayError = localError || errorMessage;

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F4F6F9]">
      <div className="relative lg:col-span-7 min-h-[320px] lg:min-h-screen bg-[#0B2A52] overflow-hidden flex flex-col justify-between p-8 lg:p-14">
        {!heroFailed && (
          <img
            src={CAMPUS_HERO}
            alt="IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL campus"
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#071C38]/95 via-[#0B2A52]/75 to-[#0B2A52]/60"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-full bg-white p-1 shadow-md shrink-0 border-2 border-[#F38B21]">
            <img
              src={SCHOOL_LOGO_URL}
              alt="IKHLAAS PRIMARY, INTERMEDIATE & KG SCHOOL logo"
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white leading-tight">
              IKHLAAS PRIMARY, INTERMEDIATE &amp; KG SCHOOL
            </div>
            <div className="text-xs font-medium text-[#FED7AA] mt-0.5">
              Learn more, Grow more
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl mt-12 lg:mt-0">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[40px] font-bold tracking-tight text-white leading-[1.15] [text-wrap:balance]">
            School Management System
          </h1>
          <p className="mt-4 text-sm sm:text-base text-[#DCE6F2] leading-relaxed max-w-lg">
            Complete platform for school administration, teachers, accountants, and parents — managing students, attendance, exams, dual-currency fees (USD &amp; SLSH), and real-time parent messaging.
          </p>
          <div className="mt-8 pt-6 border-t border-white/20 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#E8EEF6]">
            <span>Kindergarten (KG)</span>
            <span className="text-[#F38B21]" aria-hidden="true">·</span>
            <span>Primary (Class 1–4)</span>
            <span className="text-[#F38B21]" aria-hidden="true">·</span>
            <span>Intermediate (Class 5–8)</span>
            <span className="text-[#F38B21]" aria-hidden="true">·</span>
            <span>Parent Portal</span>
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 flex items-center justify-center p-8 lg:p-14 bg-white">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-start">
            <img
              src={SCHOOL_LOGO_URL}
              alt="IKHLAAS SCHOOL official crest"
              className="w-20 h-20 object-contain rounded-full border-2 border-[#E2E7EE] bg-white p-0.5 mb-5"
            />
            <p className="text-xs font-semibold text-[#F38B21] mb-1.5">
              Learn more, Grow more
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0B2A52] tracking-tight leading-snug">
              Sign in to IKHLAAS SCHOOL
            </h2>
            <p className="mt-2 text-sm text-[#526071] leading-relaxed">
              Sign in with your authorized Google account. Access is automatically matched to your role: Super Admin, Administrator, Teacher, Accountant, or Parent.
            </p>
          </div>

          {displayError && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] leading-relaxed">
              {displayError}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="w-full h-12 px-5 inline-flex items-center justify-center gap-3 rounded-lg bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0 text-[#F38B21]" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            {signingIn ? 'Signing in…' : 'Continue with Google'}
          </button>

          <p className="mt-6 text-xs text-[#64748B] leading-relaxed">
            Children&apos;s personal records, grades, fees, and private messages are protected with role-based access control.
          </p>
        </div>
      </div>
    </div>
  );
}

export function UnauthorizedView({ user }: { user: User }) {
  return (
    <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-[#E2E7EE] rounded-xl p-8">
        <div className="w-10 h-10 rounded-lg bg-[#FFF7ED] text-[#F38B21] flex items-center justify-center mb-5">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <h1 className="font-display text-xl font-bold text-[#0B2A52] mb-2">
          Account Pending Approval
        </h1>
        <p className="text-sm text-[#475569] leading-relaxed mb-4">
          You are signed in as <span className="font-semibold text-[#0F1F35]">{user.email}</span>, which is not yet assigned a role at IKHLAAS PRIMARY, INTERMEDIATE &amp; KG SCHOOL.
        </p>
        <p className="text-xs text-[#64748B] leading-relaxed mb-6">
          Share your User ID below with the School Administrator so they can assign your role (Teacher, Accountant, Administrator, or Parent):
          <span className="block mt-2 font-mono text-[11px] bg-[#F4F6F9] border border-[#E2E7EE] rounded px-2.5 py-2 text-[#0F1F35] select-all break-all">
            {user.uid}
          </span>
        </p>
        <button
          type="button"
          onClick={() => signOut(auth)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
