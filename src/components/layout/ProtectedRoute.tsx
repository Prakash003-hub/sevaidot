import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Lock, LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button, Card, FieldLabel, Input, LoadingState } from '../ui/Primitives';

export function ProtectedRoute({
  children,
  requireRole = 'staff',
}: {
  children: ReactNode;
  requireRole?: 'admin' | 'staff';
}) {
  const { user, loading, isSignedIn, isAdmin, isStaffOrAdmin, signInWithGoogle, signInWithEmail, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) {
    return <LoadingState label="Checking authentication..." />;
  }

  const allowed = requireRole === 'admin' ? isAdmin : isStaffOrAdmin;
  if (allowed) {
    return <>{children}</>;
  }

  const handleGoogle = async () => {
    try {
      setError(null);
      setBusy(true);
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed. Make sure Google Sign-In is enabled in Firebase Console → Authentication.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      setBusy(true);
      await signInWithEmail(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen subi-wallpaper flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 sm:p-7 space-y-5 border-t-4 border-t-[#167A45]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF6EF] text-[#167A45] border border-[#CEE6D8] shrink-0">
            {isSignedIn ? <ShieldAlert className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#172B22]">
              {isSignedIn ? 'Admin Access Required' : 'Admin Console Sign-In'}
            </h1>
            <p className="text-xs text-slate-500">
              {isSignedIn
                ? `Signed in as ${user.email || 'user'} (${user.role}).`
                : 'Sign in with your authorized Firebase admin account.'}
            </p>
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        {isSignedIn ? (
          <div className="space-y-3">
            <p className="text-xs text-slate-600 leading-relaxed">
              This account does not have <strong>{requireRole}</strong> privileges on Firestore. Sign out and sign in using the owner account.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={signOut}>
                <LogOut className="h-4 w-4" /> Sign Out
              </Button>
              <Link
                to="/"
                className="flex-1 inline-flex items-center justify-center rounded-xl bg-[#167A45] px-4 py-2 text-xs font-bold text-white"
              >
                Back to Site
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <Button type="button" className="w-full" loading={busy} onClick={handleGoogle}>
              Continue with Google
            </Button>

            <div className="relative flex items-center justify-center">
              <span className="h-px w-full bg-slate-200" />
              <span className="absolute bg-white px-2 text-[10px] font-bold uppercase text-slate-400">
                Or Email
              </span>
            </div>

            <form onSubmit={handleEmail} className="space-y-3">
              <div>
                <FieldLabel label="Admin Email" required />
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="prakash.131003k@gmail.com"
                />
              </div>
              <div>
                <FieldLabel label="Password" required />
                <Input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <Button type="submit" variant="outline" className="w-full" loading={busy}>
                Sign in with Email
              </Button>
            </form>

            <div className="text-center pt-1">
              <Link to="/" className="text-xs font-semibold text-[#167A45] hover:underline">
                ← Back to Public Website
              </Link>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
