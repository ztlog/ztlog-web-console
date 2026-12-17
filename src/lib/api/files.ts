import { api } from './client';
import { ApiResponse } from './types';

/** POST /v1/file/upload 응답 (백엔드 FileUploadResDto) */
export interface FileUploadResult {
  fileNo?: number;
  /** 업로드된 파일의 S3 URL */
  filePath?: string;
  /** 원본 파일명 */
  fileName?: string;
  fileExt?: string;
  ctntNo?: string | null;
  inpDttm?: string;
}

/** 백엔드 CommonConstants와 같은 제한. 서버에 보내기 전에 미리 걸러 불필요한 요청을 줄인다. */
export const IMAGE_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const IMAGE_UPLOAD_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp'] as const;
export const IMAGE_UPLOAD_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
/** <input type="file" accept> 값 */
export const IMAGE_UPLOAD_ACCEPT = IMAGE_UPLOAD_CONTENT_TYPES.join(',');

/** 업로드할 수 없는 파일이면 사용자에게 보여줄 오류 메시지를, 괜찮으면 null을 반환한다. */
export function validateImageFile(file: File): string | null {
  if (file.size === 0) return '빈 파일은 업로드할 수 없습니다.';
  if (file.size > IMAGE_UPLOAD_MAX_BYTES) return '이미지는 10MB 이하만 업로드할 수 있습니다.';
  const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.') + 1).toLowerCase() : '';
  const typeOk = (IMAGE_UPLOAD_CONTENT_TYPES as readonly string[]).includes(file.type.toLowerCase());
  const extOk = (IMAGE_UPLOAD_EXTENSIONS as readonly string[]).includes(ext);
  if (!typeOk || !extOk) return 'JPG, PNG, GIF, WebP 이미지만 업로드할 수 있습니다.';
  return null;
}

export const filesApi = {
  /**
   * 이미지를 S3에 올리고 URL(filePath)을 돌려받는다.
   * @param options.directory S3 디렉토리 (백엔드 기본값 images/content)
   * @param options.ctntNo    연결할 게시물 번호 (선택)
   */
  uploadImage: (file: File, options: { directory?: string; ctntNo?: number } = {}): Promise<ApiResponse<FileUploadResult>> => {
    const formData = new FormData();
    formData.append('file', file);
    const params = new URLSearchParams();
    if (options.directory) params.set('directory', options.directory);
    if (options.ctntNo) params.set('ctntNo', String(options.ctntNo));
    const query = params.toString();
    return api.upload(`/v1/file/upload${query ? `?${query}` : ''}`, formData);
  },
};
