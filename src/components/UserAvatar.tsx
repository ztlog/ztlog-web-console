interface UserAvatarProps {
  /** 사용자 이름. 없으면(불러오는 중·실패) 기본 사람 아이콘을 보여준다. */
  name?: string | null;
  /** 지름(px) */
  size?: number;
  /** 배경·글자색 클래스 (어두운 사이드바 등 배경에 맞게 바꿀 때) */
  colorClassName?: string;
  className?: string;
}

/**
 * 사용자 이름 첫 글자로 만든 원형 아바타.
 * 사용자 정보에 프로필 이미지가 없어 고정 이미지 대신 이름으로 구분한다. 장식용이므로 스크린리더에서는 숨긴다.
 */
export default function UserAvatar({ name, size = 32, colorClassName = 'bg-primary text-white', className = '' }: UserAvatarProps) {
  const initial = name?.trim().charAt(0).toUpperCase() ?? '';
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none ${colorClassName} ${className}`}
    >
      {initial || (
        <svg className="h-3/5 w-3/5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      )}
    </span>
  );
}
