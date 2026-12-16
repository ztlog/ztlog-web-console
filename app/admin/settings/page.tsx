'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/contexts/AuthContext';
import { authApi } from '@/lib/api/auth';
import { AuthExpiredError } from '@/lib/api/client';
import { ActiveUser, PendingUser, UserGrant } from '@/lib/api/types';
import ConfirmModal from '@/components/ConfirmModal';

const inputClass =
  'w-full px-4 py-2.5 border border-border rounded-lg text-sm text-text bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary disabled:opacity-50';

function formatDate(value?: string): string {
  if (!value) return '-';
  const time = new Date(value.replace(' ', 'T'));
  return Number.isNaN(time.getTime()) ? value : time.toLocaleDateString('ko-KR');
}

export default function SettingsPage() {
  const { logout, user, userLoading } = useAuth();
  // 가입 승인 API는 ADMIN 전용이라 USER 계정에는 섹션을 보여주지 않는다. 사용자 관리는 모든 계정이 쓸 수 있다.
  const isAdmin = user?.grant === 'ADMIN';

  // 비밀번호 변경 state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  // 가입 승인 state
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [pendingReloadKey, setPendingReloadKey] = useState(0);
  const [approvingUserNo, setApprovingUserNo] = useState<number | null>(null);
  const [rejectingUserNo, setRejectingUserNo] = useState<number | null>(null);
  const [confirmReject, setConfirmReject] = useState<PendingUser | null>(null);
  const [approveError, setApproveError] = useState('');
  const [approveSuccess, setApproveSuccess] = useState('');

  // 사용자 관리 state
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [activeLoading, setActiveLoading] = useState(true);
  const [activeReloadKey, setActiveReloadKey] = useState(0);
  const [changingUserNo, setChangingUserNo] = useState<number | null>(null);
  const [confirmGrant, setConfirmGrant] = useState<{ target: ActiveUser; grant: UserGrant } | null>(null);
  const [grantError, setGrantError] = useState('');
  const [grantSuccess, setGrantSuccess] = useState('');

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

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError('');

    // 백엔드 PasswordChangeReqDto 검증 규칙과 맞춘다.
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('모든 항목을 입력해 주세요.');
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 100) {
      setPasswordError('새 비밀번호는 8자 이상이어야 합니다.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('새 비밀번호가 일치하지 않습니다.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('새 비밀번호가 현재 비밀번호와 같습니다.');
      return;
    }

    setPasswordLoading(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setPasswordChanged(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (e) {
      if (e instanceof AuthExpiredError) {
        logout();
      } else {
        setPasswordError(e instanceof Error ? e.message : '비밀번호 변경에 실패했습니다. 다시 시도해 주세요.');
      }
    } finally {
      setPasswordLoading(false);
    }
  }

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    authApi.getPendingUsers()
      .then(res => {
        if (!cancelled) setPendingUsers(Array.isArray(res.data) ? res.data : []);
      })
      .catch((e: unknown) => {
        if (!cancelled) setApproveError(e instanceof Error ? e.message : '승인 대기 목록을 불러오지 못했습니다.');
      })
      .finally(() => {
        if (!cancelled) setPendingLoading(false);
      });
    return () => { cancelled = true; };
  }, [isAdmin, pendingReloadKey]);

  useEffect(() => {
    let cancelled = false;
    authApi.getActiveUsers()
      .then(res => {
        if (!cancelled) setActiveUsers(Array.isArray(res.data) ? res.data : []);
      })
      .catch((e: unknown) => {
        if (!cancelled) setGrantError(e instanceof Error ? e.message : '사용자 목록을 불러오지 못했습니다.');
      })
      .finally(() => {
        if (!cancelled) setActiveLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeReloadKey]);

  function reloadPendingUsers() {
    setPendingLoading(true);
    setPendingReloadKey(k => k + 1);
  }

  function reloadActiveUsers() {
    setActiveLoading(true);
    setActiveReloadKey(k => k + 1);
  }

  async function handleApprove(user: PendingUser) {
    setApproveError('');
    setApproveSuccess('');
    setApprovingUserNo(user.userNo);
    try {
      await authApi.approve(user.userNo);
      setApproveSuccess(`${user.username}(${user.userId}) 님의 가입을 승인했습니다.`);
      reloadPendingUsers();
      // 승인한 계정이 사용자 관리 목록에 나타나도록 함께 다시 불러온다.
      reloadActiveUsers();
    } catch (e) {
      if (e instanceof AuthExpiredError) {
        logout();
      } else {
        setApproveError(e instanceof Error ? e.message : '가입 승인에 실패했습니다.');
      }
    } finally {
      setApprovingUserNo(null);
    }
  }

  async function handleReject(user: PendingUser) {
    setConfirmReject(null);
    setApproveError('');
    setApproveSuccess('');
    setRejectingUserNo(user.userNo);
    try {
      await authApi.reject(user.userNo);
      setApproveSuccess(`${user.username}(${user.userId}) 님의 가입을 거절했습니다.`);
      reloadPendingUsers();
    } catch (e) {
      if (e instanceof AuthExpiredError) {
        logout();
      } else {
        setApproveError(e instanceof Error ? e.message : '가입 거절에 실패했습니다.');
      }
    } finally {
      setRejectingUserNo(null);
    }
  }

  async function handleChangeGrant(target: ActiveUser, grant: UserGrant) {
    setConfirmGrant(null);
    setGrantError('');
    setGrantSuccess('');
    setChangingUserNo(target.userNo);
    try {
      await authApi.changeGrant(target.userNo, grant);
      setGrantSuccess(`${target.username}(${target.userId}) 님의 권한을 ${grant}로 변경했습니다.`);
      reloadActiveUsers();
    } catch (e) {
      if (e instanceof AuthExpiredError) {
        logout();
      } else {
        setGrantError(e instanceof Error ? e.message : '권한 변경에 실패했습니다.');
      }
    } finally {
      setChangingUserNo(null);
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
      {confirmReject && (
        <ConfirmModal
          message={`${confirmReject.username}(${confirmReject.userId}) 님의 가입을 거절하시겠습니까?\n가입 신청이 삭제됩니다.`}
          onConfirm={() => handleReject(confirmReject)}
          onCancel={() => setConfirmReject(null)}
        />
      )}
      {confirmGrant && (
        <ConfirmModal
          message={`${confirmGrant.target.username}(${confirmGrant.target.userId}) 님의 권한을 ${confirmGrant.grant}로 변경하시겠습니까?`}
          onConfirm={() => handleChangeGrant(confirmGrant.target, confirmGrant.grant)}
          onCancel={() => setConfirmGrant(null)}
        />
      )}

      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-text">설정</h1>
        <p className="text-text-light text-sm mt-1">계정 및 보안 설정을 관리합니다</p>
      </div>

      {/* Password change */}
      <div className="bg-card rounded-lg shadow-sm border border-border p-6">
        <h3 className="text-base font-semibold text-text mb-1">비밀번호 변경</h3>
        <p className="text-text-light text-sm mb-5">보안을 위해 주기적으로 비밀번호를 변경하세요</p>

        {passwordError && (
          <div role="alert" className="mb-4 px-4 py-3 bg-danger/10 border border-danger/20 rounded-lg text-sm text-danger">
            {passwordError}
          </div>
        )}
        {passwordChanged ? (
          // 비밀번호를 바꾸면 서버가 기존 리프레시 토큰을 무효화해 곧 세션이 끊긴다. 바로 다시 로그인하도록 안내한다.
          <div role="status" className="px-4 py-3 bg-success/10 border border-success/20 rounded-lg text-sm text-success">
            <p>비밀번호가 변경되었습니다. 새 비밀번호로 다시 로그인해 주세요.</p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-3 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-hover transition-colors"
            >
              다시 로그인
            </button>
          </div>
        ) : (
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label htmlFor="current-password" className="block text-sm font-medium text-text mb-1.5">현재 비밀번호</label>
              <input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="현재 비밀번호를 입력하세요"
                autoComplete="current-password"
                disabled={passwordLoading}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="new-password" className="block text-sm font-medium text-text mb-1.5">새 비밀번호</label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="새 비밀번호를 입력하세요 (8자 이상)"
                autoComplete="new-password"
                maxLength={100}
                disabled={passwordLoading}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="block text-sm font-medium text-text mb-1.5">새 비밀번호 확인</label>
              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="새 비밀번호를 다시 입력하세요"
                autoComplete="new-password"
                maxLength={100}
                disabled={passwordLoading}
                className={inputClass}
              />
            </div>
            <div className="pt-2">
              <button
                type="submit"
                disabled={passwordLoading}
                className="px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {passwordLoading ? '변경 중...' : '비밀번호 변경'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 가입 승인 */}
      {isAdmin && (
      <div className="bg-card rounded-lg shadow-sm border border-border p-6">
        <h3 className="text-base font-semibold text-text mb-1">가입 승인</h3>
        <p className="text-text-light text-sm mb-5">가입 신청한 계정은 승인 전까지 로그인할 수 없습니다.</p>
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
        {pendingLoading ? (
          <p role="status" aria-live="polite" className="text-sm text-text-light">불러오는 중...</p>
        ) : pendingUsers.length === 0 ? (
          <p className="text-sm text-text-light">승인 대기 중인 사용자가 없습니다.</p>
        ) : (
          <ul className="divide-y divide-border border border-border rounded-lg">
            {pendingUsers.map(user => (
              <li key={user.userNo} className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-text">
                    {user.username} <span className="font-normal text-text-light">({user.userId})</span>
                  </p>
                  <p className="text-xs text-text-light mt-0.5">신청일 {formatDate(user.inpDttm)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReject(user)}
                    disabled={approvingUserNo !== null || rejectingUserNo !== null}
                    aria-label={`${user.username}(${user.userId}) 가입 거절`}
                    className="px-4 py-2 border border-border text-text-light rounded-lg text-sm font-medium hover:text-danger hover:border-danger transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {rejectingUserNo === user.userNo ? '거절 중...' : '거절'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApprove(user)}
                    disabled={approvingUserNo !== null || rejectingUserNo !== null}
                    aria-label={`${user.username}(${user.userId}) 가입 승인`}
                    className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {approvingUserNo === user.userNo ? '승인 중...' : '승인'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      )}

      {/* 사용자 관리 */}
      <div className="bg-card rounded-lg shadow-sm border border-border p-6">
        <h3 className="text-base font-semibold text-text mb-1">사용자 관리</h3>
        <p className="text-text-light text-sm mb-5">승인된 계정의 권한을 관리합니다.</p>
        {grantError && (
          <div role="alert" className="mb-4 px-4 py-3 bg-danger/10 border border-danger/20 rounded-lg text-sm text-danger">
            {grantError}
          </div>
        )}
        {grantSuccess && (
          <div role="status" className="mb-4 px-4 py-3 bg-success/10 border border-success/20 rounded-lg text-sm text-success">
            {grantSuccess}
          </div>
        )}
        {activeLoading ? (
          <p role="status" aria-live="polite" className="text-sm text-text-light">불러오는 중...</p>
        ) : activeUsers.length === 0 ? (
          <p className="text-sm text-text-light">승인된 사용자가 없습니다.</p>
        ) : (
          <ul className="divide-y divide-border border border-border rounded-lg">
            {activeUsers.map(target => {
              const nextGrant: UserGrant = target.grant === 'ADMIN' ? 'USER' : 'ADMIN';
              const isMe = target.userId === user?.userId;
              return (
                <li key={target.userNo} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-text">
                      {target.username} <span className="font-normal text-text-light">({target.userId})</span>
                      {isMe && <span className="ml-1.5 text-xs font-normal text-text-light">· 나</span>}
                    </p>
                    <p className="text-xs text-text-light mt-0.5">권한 {target.grant} · 가입일 {formatDate(target.inpDttm)}</p>
                  </div>
                  {/* 권한은 다른 계정이 부여해야 하므로 내 계정에는 변경 버튼을 두지 않는다. */}
                  {!isMe && (
                  <button
                    type="button"
                    onClick={() => setConfirmGrant({ target, grant: nextGrant })}
                    disabled={changingUserNo !== null}
                    aria-label={`${target.username}(${target.userId}) 권한을 ${nextGrant}로 변경`}
                    className="px-4 py-2 border border-border text-text rounded-lg text-sm font-medium hover:bg-bg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {changingUserNo === target.userNo ? '변경 중...' : `${nextGrant}로 변경`}
                  </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Session info */}
      <div className="bg-card rounded-lg shadow-sm border border-border p-6">
        <h3 className="text-base font-semibold text-text mb-1">로그인 정보</h3>
        <p className="text-text-light text-sm mb-5">이 브라우저에 로그인된 계정입니다</p>
        <div className="flex items-center p-4 bg-bg rounded-lg border border-border">
          <div className="flex items-center gap-3 min-w-0">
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
            <div className="min-w-0">
              <p className="text-sm font-medium text-text truncate">
                {userLoading ? '불러오는 중...' : user ? `${user.username} (${user.userId})` : '사용자 정보를 불러오지 못했습니다'}
              </p>
              {user && <p className="text-xs text-text-light mt-0.5">권한: {user.grant}</p>}
            </div>
          </div>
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
