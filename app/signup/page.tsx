'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { authApi } from '@/lib/api/auth';

const inputClass = `w-full px-4 py-2.5 border border-border rounded-lg text-sm text-text bg-white
  focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors disabled:opacity-50`;

// 백엔드 SignupReqDto 검증 규칙과 맞춘다.
function validate(userId: string, username: string, password: string, confirm: string): string {
  if (!userId || !username || !password || !confirm) return '모든 항목을 입력해주세요.';
  if (userId.length < 4 || userId.length > 20) return '아이디는 4~20자여야 합니다.';
  if (username.length < 2 || username.length > 20) return '이름은 2~20자여야 합니다.';
  if (password.length < 8 || password.length > 100) return '비밀번호는 8자 이상이어야 합니다.';
  if (password !== confirm) return '비밀번호가 일치하지 않습니다.';
  return '';
}

export default function SignupPage() {
  const [userId, setUserId] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function handleSignup(e: FormEvent) {
    e.preventDefault();
    const message = validate(userId.trim(), username.trim(), password, confirm);
    if (message) {
      setError(message);
      return;
    }
    setLoading(true);
    setError('');
    try {
      await authApi.signup(userId.trim(), username.trim(), password);
      setDone(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '가입 신청 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-text">
            <span className="text-primary">ZT</span>Log Admin
          </h1>
          <p className="text-text-light mt-2">관리자 계정 가입 신청</p>
        </div>

        <div className="bg-card rounded-lg shadow-lg border border-border p-8">
          {done ? (
            <div role="status" className="text-center">
              <p className="text-sm text-text">가입 신청이 완료되었습니다.</p>
              <p className="mt-1 text-sm text-text-light">기존 관리자가 승인하면 로그인할 수 있습니다.</p>
              <Link href="/login" className="mt-6 inline-block text-sm font-medium text-primary hover:underline">
                로그인으로 돌아가기
              </Link>
            </div>
          ) : (
            <>
              {error && (
                <div id="signup-error" role="alert" className="mb-4 p-3 bg-danger/10 text-danger text-sm rounded-lg">
                  {error}
                </div>
              )}
              <form onSubmit={handleSignup} noValidate className="space-y-5">
                <div>
                  <label htmlFor="signup-userId" className="block text-sm font-medium text-text mb-1.5">아이디</label>
                  <input id="signup-userId" type="text" value={userId} onChange={e => setUserId(e.target.value)}
                    placeholder="4~20자" autoComplete="username" maxLength={20} disabled={loading} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="signup-username" className="block text-sm font-medium text-text mb-1.5">이름</label>
                  <input id="signup-username" type="text" value={username} onChange={e => setUsername(e.target.value)}
                    placeholder="2~20자" autoComplete="name" maxLength={20} disabled={loading} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="signup-password" className="block text-sm font-medium text-text mb-1.5">비밀번호</label>
                  <input id="signup-password" type="password" value={password} onChange={e => setPassword(e.target.value)}
                    placeholder="8자 이상" autoComplete="new-password" maxLength={100} disabled={loading} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="signup-confirm" className="block text-sm font-medium text-text mb-1.5">비밀번호 확인</label>
                  <input id="signup-confirm" type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
                    placeholder="비밀번호를 다시 입력하세요" autoComplete="new-password" maxLength={100} disabled={loading} className={inputClass} />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary-hover transition-colors
                    focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2
                    disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? '신청 중...' : '가입 신청'}
                </button>
              </form>
              <p className="mt-6 text-center text-sm text-text-light">
                이미 계정이 있으신가요?{' '}
                <Link href="/login" className="font-medium text-primary hover:underline">로그인</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
