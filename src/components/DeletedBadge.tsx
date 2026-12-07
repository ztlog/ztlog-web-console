/** 소프트 삭제된 게시물(deletedYn === 'Y') 표시용 배지 */
export default function DeletedBadge() {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-danger/10 text-danger border border-danger/30">
      삭제됨
    </span>
  );
}
