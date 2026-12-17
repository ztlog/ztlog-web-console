'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/contexts/AuthContext';
import { authApi } from '@/lib/api/auth';
import { AuthExpiredError } from '@/lib/api/client';
import { notiApi } from '@/lib/api/noti';
import { ApiResponse, Noti, NotiList } from '@/lib/api/types';
import Link from 'next/link';
import UserAvatar from '@/components/UserAvatar';

interface HeaderProps {
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
}

/** 알림 목록을 다시 불러오는 간격 (실시간 연결 없이 폴링) */
const NOTI_POLL_MS = 60_000;

/** 서버 시각("yyyy-MM-dd HH:mm:ss")을 "5분 전" 같은 표시용 문자열로 바꾼다. */
function formatNotiTime(inpDttm: string): string {
  const time = new Date(inpDttm.replace(' ', 'T')).getTime();
  if (Number.isNaN(time)) return inpDttm;
  const diffMin = Math.floor((Date.now() - time) / 60_000);
  if (diffMin < 1) return '방금 전';
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}일 전`;
  return inpDttm.slice(0, 10);
}

export default function Header({ onToggleSidebar, sidebarOpen }: HeaderProps) {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const router = useRouter();
  const { logout, user, userLoading } = useAuth();
  const [notifications, setNotifications] = useState<Noti[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const notificationsButtonRef = useRef<HTMLButtonElement>(null);
  const notificationsMenuRef = useRef<HTMLDivElement>(null);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  function handleHeaderSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = headerSearch.trim();
    if (q) {
      router.push(`/admin/contents?q=${encodeURIComponent(q)}&type=TITLE_CONTENT`);
    }
  }

  async function handleLogout() {
    try {
      await authApi.logout();
    } catch (e) {
      // 로그아웃 API 실패해도 로컬 토큰은 제거
      if (e instanceof AuthExpiredError) {
        // Already logged out
      }
    }
    logout();
  }

  function closeMenus() {
    setShowNotifications(false);
    setShowProfileMenu(false);
  }

  function applyNotiList(res: ApiResponse<NotiList>) {
    setNotifications(res.data?.list ?? []);
    setUnreadCount(res.data?.unreadCount ?? 0);
  }

  // 알림은 부가 기능이라 실패해도 화면을 막지 않는다 (토큰 만료는 client에서 처리)
  function handleNotiError(message: string, e: unknown) {
    if (!(e instanceof AuthExpiredError)) console.error(message, e);
  }

  function loadNotifications() {
    notiApi.getList()
      .then(applyNotiList)
      .catch(e => handleNotiError('알림 조회 실패', e));
  }

  // 로그인 사용자가 정해지면 불러오고, 탭이 보일 때만 주기적으로 다시 불러온다.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const load = () => {
      notiApi.getList()
        .then(res => {
          if (!cancelled) applyNotiList(res);
        })
        .catch(e => handleNotiError('알림 조회 실패', e));
    };
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, NOTI_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user]);

  async function handleNotiClick(noti: Noti) {
    closeMenus();
    if (noti.readYn === 'Y') return;
    setNotifications(prev => prev.map(n => (n.notiNo === noti.notiNo ? { ...n, readYn: 'Y' } : n)));
    setUnreadCount(prev => Math.max(0, prev - 1));
    try {
      await notiApi.read(noti.notiNo);
    } catch (e) {
      handleNotiError('알림 읽음 처리 실패', e);
      loadNotifications();
    }
  }

  async function handleReadAll() {
    setNotifications(prev => prev.map(n => ({ ...n, readYn: 'Y' })));
    setUnreadCount(0);
    try {
      await notiApi.readAll();
    } catch (e) {
      handleNotiError('알림 전체 읽음 처리 실패', e);
      loadNotifications();
    }
  }

  // Escape로 열린 메뉴 닫기 + 트리거 버튼으로 포커스 복귀
  useEffect(() => {
    if (!showNotifications && !showProfileMenu) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (showNotifications) {
        setShowNotifications(false);
        notificationsButtonRef.current?.focus();
      }
      if (showProfileMenu) {
        setShowProfileMenu(false);
        profileButtonRef.current?.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showNotifications, showProfileMenu]);

  // 메뉴가 열리면 첫 항목으로 포커스 이동 (알림이 없으면 패널 자체로)
  useEffect(() => {
    if (showNotifications) {
      const panel = notificationsMenuRef.current;
      (panel?.querySelector<HTMLElement>('a, button') ?? panel)?.focus();
    }
  }, [showNotifications]);

  useEffect(() => {
    if (showProfileMenu) {
      profileMenuRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    }
  }, [showProfileMenu]);

  const focusRing =
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded-lg';

  return (
    <>
      <header className="h-16 bg-card border-b border-border flex items-center justify-between px-6 sticky top-0 z-10">
        {/* Left: Hamburger + Search */}
        <div className="flex items-center gap-4">
          <button
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? '사이드바 메뉴 닫기' : '사이드바 메뉴 열기'}
            aria-expanded={sidebarOpen}
            aria-controls="primary-sidebar"
            className={`lg:hidden text-text-light hover:text-text transition-colors ${focusRing}`}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <form onSubmit={handleHeaderSearch} className="hidden sm:flex items-center bg-bg rounded-lg px-3 py-2">
            <label htmlFor="header-search" className="sr-only">게시물 검색</label>
            <svg className="w-4 h-4 text-text-light mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              id="header-search"
              type="text"
              value={headerSearch}
              onChange={(e) => setHeaderSearch(e.target.value)}
              placeholder="검색..."
              className="bg-transparent border-none outline-none text-sm text-text w-48"
            />
          </form>
        </div>

        {/* Right: Notifications + Profile */}
        <div className="flex items-center gap-3">
          {/* Notifications */}
          <div className="relative">
            <button
              ref={notificationsButtonRef}
              onClick={() => {
                // 패널을 열 때 최신 목록으로 갱신
                if (!showNotifications) loadNotifications();
                setShowNotifications(!showNotifications);
                setShowProfileMenu(false);
              }}
              aria-haspopup="dialog"
              aria-expanded={showNotifications}
              aria-controls="notification-menu"
              aria-label={unreadCount > 0 ? `알림, 읽지 않은 알림 ${unreadCount}개` : '알림'}
              className={`relative p-2 text-text-light hover:text-text transition-colors ${focusRing}`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-danger rounded-full text-white text-[10px] flex items-center justify-center"
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div
                id="notification-menu"
                ref={notificationsMenuRef}
                role="dialog"
                aria-label="알림"
                tabIndex={-1}
                className="absolute right-0 top-full mt-2 w-72 bg-card rounded-lg shadow-lg border border-border py-2 focus:outline-none"
              >
                <div className="px-4 py-2 border-b border-border flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-text">알림</h4>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleReadAll}
                      className={`text-xs text-primary hover:underline ${focusRing}`}
                    >
                      모두 읽음
                    </button>
                  )}
                </div>
                {notifications.length > 0 ? (
                  <ul className="py-1 max-h-96 overflow-y-auto">
                    {notifications.map(n => {
                      const read = n.readYn === 'Y';
                      const body = (
                        <>
                          <p className={`text-sm ${read ? 'text-text-light' : 'text-text font-medium'}`}>{n.message}</p>
                          <p className="text-xs text-text-light mt-0.5">{formatNotiTime(n.inpDttm)}</p>
                        </>
                      );
                      const itemClass = `block w-full text-left px-4 py-2.5 hover:bg-bg transition-colors ${focusRing}`;
                      return (
                        <li key={n.notiNo}>
                          {n.link ? (
                            <Link href={n.link} onClick={() => handleNotiClick(n)} className={itemClass}>
                              {body}
                            </Link>
                          ) : (
                            <button type="button" onClick={() => handleNotiClick(n)} className={itemClass}>
                              {body}
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="px-4 py-6 text-sm text-text-light text-center">새 알림이 없습니다</p>
                )}
              </div>
            )}
          </div>

          {/* Profile */}
          <div className="relative">
            <button
              ref={profileButtonRef}
              onClick={() => {
                setShowProfileMenu(!showProfileMenu);
                setShowNotifications(false);
              }}
              aria-haspopup="menu"
              aria-expanded={showProfileMenu}
              aria-controls="profile-menu"
              className={`flex items-center gap-2 hover:bg-bg rounded-lg px-2 py-1.5 transition-colors ${focusRing}`}
            >
              <UserAvatar name={user?.username} size={32} />
              {userLoading ? (
                <span aria-hidden="true" className="hidden sm:block w-14 h-4 rounded bg-bg animate-pulse" />
              ) : (
                <span className="hidden sm:block text-sm text-text font-medium">{user?.username ?? '사용자'}</span>
              )}
              <span className="sr-only sm:hidden">{user?.username ?? '사용자'} 메뉴</span>
              <svg className="w-4 h-4 text-text-light" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showProfileMenu && (
              <div
                id="profile-menu"
                ref={profileMenuRef}
                role="menu"
                aria-label="프로필 메뉴"
                className="absolute right-0 top-full mt-2 w-48 bg-card rounded-lg shadow-lg border border-border py-2"
              >
                <Link
                  href="/admin/profile"
                  role="menuitem"
                  className={`block px-4 py-2 text-sm text-text hover:bg-bg transition-colors ${focusRing}`}
                >
                  <span className="flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                    프로필
                  </span>
                </Link>
                <Link
                  href="/admin/settings"
                  role="menuitem"
                  className={`block px-4 py-2 text-sm text-text hover:bg-bg transition-colors ${focusRing}`}
                >
                  <span className="flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                    설정
                  </span>
                </Link>
                <div className="border-t border-border my-1"></div>
                <button
                  onClick={handleLogout}
                  role="menuitem"
                  className={`w-full text-left block px-4 py-2 text-sm text-danger hover:bg-bg transition-colors ${focusRing}`}
                >
                  <span className="flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                      />
                    </svg>
                    로그아웃
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Backdrop */}
      {(showNotifications || showProfileMenu) && (
        <div className="fixed inset-0 z-5" onClick={closeMenus} aria-hidden="true" />
      )}
    </>
  );
}
