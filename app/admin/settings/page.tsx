'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/contexts/AuthContext';
import { authApi } from '@/lib/api/auth';
import { AuthExpiredError } from '@/lib/api/client';

export default function SettingsPage() {
  const { logout } = useAuth();

  // 가입 승인 state
  const [approveUserNo, setApproveUserNo] = useState('');
  const [approveLoading, setApproveLoading] = useState(false);
  const [approveError, setApproveError] = useState('');
  const [approveSuccess, setApproveSuccess] = useState('');

  // Withdraw state
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);
  const [withdrawConfirmText, setWithdrawConfirmText] = useState('');
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [withdrawError, setWithdrawError] = useState('');

  async function handleLogout() {
    try {
      await authApi.logout();
    } catch {
      // 로그아웃 API가 실패해도 로컬 토큰은 제거한다.
    }
    logout();
  }

  async function handleApprove(e: React.FormEvent) {
    e.preventDefault();
    setApproveError('');
    setApproveSuccess('');
    const userNo = approveUserNo.trim();
    if (!/^[1-9]\d*$/.test(userNo)) {
      setApproveError('승인할 사용자 번호를 숫자로 입력해 주세요.');
      return;
    }
    setApproveLoading(true);
    try {
      await authApi.approve(Number(userNo));
      setApproveSuccess(`사용자 #${userNo}의 가입을 승인했습니다.`);
      setApproveUserNo('');
    } catch (e) {
      if (e instanceof AuthExpiredError) {
        logout();
      } else {
        setApproveError(e instanceof Error ? e.message : '가입 승인에 실패했습니다.');
      }
    } finally {
      setApproveLoading(false);
    }
  }

  async function handleWithdraw() {
    setWithdrawError('');
    setWithdrawLoading(true);
    try {
      await authApi.withdraw();
      logout();
    } catch (e) {
      if (e instanceof AuthExpiredError) {
        logout();
      } else {
        setWithdrawError('회원 탈퇴에 실패했습니다. 다시 시도해 주세요.');
        setWithdrawLoading(false);
      }
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-text">설정</h1>
        <p className="text-text-light text-sm mt-1">계정 및 보안 설정을 관리합니다</p>
      </div>

      {/* Password change */}
      <div className="bg-card rounded-lg shadow-sm border border-border p-6">
        <h3 className="text-base font-semibold text-text mb-1">비밀번호 변경</h3>
        <p className="text-text-light text-sm mb-5">보안을 위해 주기적으로 비밀번호를 변경하세요</p>

        {/* 백엔드에 비밀번호 변경 API가 아직 없다. 실제로 바뀌지 않는데 성공 메시지를 보여주지 않도록 폼을 비활성화한다. */}
        <div role="status" className="mb-4 px-4 py-3 bg-bg border border-border rounded-lg text-sm text-text-light">
          비밀번호 변경 기능은 준비 중입니다.
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="current-password" className="block text-sm font-medium text-text mb-1.5">현재 비밀번호</label>
            <input id="current-password" type="password" placeholder="현재 비밀번호를 입력하세요" disabled className="w-full px-4 py-2.5 border border-border rounded-lg text-sm text-text bg-white disabled:opacity-50 disabled:cursor-not-allowed" />
          </div>
          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-text mb-1.5">새 비밀번호</label>
            <input id="new-password" type="password" placeholder="새 비밀번호를 입력하세요 (8자 이상)" disabled className="w-full px-4 py-2.5 border border-border rounded-lg text-sm text-text bg-white disabled:opacity-50 disabled:cursor-not-allowed" />
          </div>
          <div>
            <label htmlFor="confirm-password" className="block text-sm font-medium text-text mb-1.5">새 비밀번호 확인</label>
            <input id="confirm-password" type="password" placeholder="새 비밀번호를 다시 입력하세요" disabled className="w-full px-4 py-2.5 border border-border rounded-lg text-sm text-text bg-white disabled:opacity-50 disabled:cursor-not-allowed" />
          </div>
          <div className="pt-2">
            <button
              type="button"
              disabled
              className="px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              비밀번호 변경
            </button>
          </div>
        </div>
      </div>

      {/* 가입 승인 */}
      <div className="bg-card rounded-lg shadow-sm border border-border p-6">
        <h3 className="text-base font-semibold text-text mb-1">가입 승인</h3>
        <p className="text-text-light text-sm mb-5">
          가입 신청한 계정은 승인 전까지 로그인할 수 없습니다. 승인할 사용자 번호를 입력하세요.
        </p>
        {approveError && (
          <div role="alert" className="mb-4 px-4 py-3 bg-danger/10 border border-danger/20 rounded-lg text-sm text-danger">
            {approveError}
          </div>
        )}
        {approveSuccess && (
          <div role="status" className="mb-4 px-4 py-3 bg-success/10 border border-success/20 rounded-lg text-sm text-success">
            {approveSuccess}
          </div>
        )}
        <form onSubmit={handleApprove} className="flex gap-2">
          <label htmlFor="approve-user-no" className="sr-only">사용자 번호</label>
          <input
            id="approve-user-no"
            type="text"
            inputMode="numeric"
            value={approveUserNo}
            onChange={(e) => setApproveUserNo(e.target.value)}
            placeholder="사용자 번호"
            disabled={approveLoading}
            className="w-40 px-4 py-2.5 border border-border rounded-lg text-sm text-text bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={approveLoading}
            className="px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {approveLoading ? '승인 중...' : '승인'}
          </button>
        </form>
      </div>

      {/* Session info */}
      <div className="bg-card rounded-lg shadow-sm border border-border p-6">
        <h3 className="text-base font-semibold text-text mb-1">세션 관리</h3>
        <p className="text-text-light text-sm mb-5">현재 로그인된 세션을 관리합니다</p>
        <div className="flex items-center justify-between p-4 bg-bg rounded-lg border border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-text">현재 세션</p>
              <p className="text-xs text-text-light mt-0.5">현재 기기에서 로그인됨</p>
            </div>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-success font-medium">
            <span className="w-1.5 h-1.5 bg-success rounded-full" />
            활성
          </span>
        </div>
        <div className="mt-4">
          <button
            type="button"
            onClick={handleLogout}
            className="text-sm text-text-light hover:text-text transition-colors underline underline-offset-2"
          >
            로그아웃
          </button>
        </div>
      </div>

      {/* Danger zone */}
      <div className="bg-card rounded-lg shadow-sm border border-danger/30 p-6">
        <h3 className="text-base font-semibold text-danger mb-1">위험 구역</h3>
        <p className="text-text-light text-sm mb-5">아래 작업은 되돌릴 수 없습니다. 신중하게 진행하세요.</p>

        {!showWithdrawConfirm ? (
          <div className="flex items-center justify-between p-4 border border-border rounded-lg">
            <div>
              <p className="text-sm font-medium text-text">계정 탈퇴</p>
              <p className="text-xs text-text-light mt-0.5">계정 및 모든 데이터가 영구적으로 삭제됩니다</p>
            </div>
            <button
              onClick={() => setShowWithdrawConfirm(true)}
              className="px-4 py-2 border border-danger text-danger rounded-lg text-sm font-medium hover:bg-danger hover:text-white transition-colors"
            >
              탈퇴하기
            </button>
          </div>
        ) : (
          <div className="p-4 border border-danger/50 rounded-lg bg-danger/5">
            <p className="text-sm font-medium text-text mb-3">
              정말로 탈퇴하시겠습니까? 확인을 위해 아래에{' '}
              <span className="font-bold text-danger">탈퇴합니다</span>를 입력하세요.
            </p>
            {withdrawError && (
              <div role="alert" className="mb-3 px-3 py-2 bg-danger/10 border border-danger/20 rounded text-xs text-danger">
                {withdrawError}
              </div>
            )}
            <input
              type="text"
              value={withdrawConfirmText}
              onChange={(e) => setWithdrawConfirmText(e.target.value)}
              placeholder="탈퇴합니다"
              className="w-full px-4 py-2.5 border border-border rounded-lg text-sm text-text bg-white focus:outline-none focus:ring-2 focus:ring-danger/30 focus:border-danger mb-3"
            />
            <div className="flex gap-3">
              <button
                onClick={handleWithdraw}
                disabled={withdrawConfirmText !== '탈퇴합니다' || withdrawLoading}
                className="px-4 py-2 bg-danger text-white rounded-lg text-sm font-medium hover:bg-danger/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {withdrawLoading ? '처리 중...' : '탈퇴 확인'}
              </button>
              <button
                onClick={() => {
                  setShowWithdrawConfirm(false);
                  setWithdrawConfirmText('');
                  setWithdrawError('');
                }}
                className="px-4 py-2 border border-border text-text rounded-lg text-sm font-medium hover:bg-bg transition-colors"
              >
                취소
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
