// 개발 서버(React Refresh)만 eval이 필요하다. 'unsafe-inline'은 Next.js 인라인 하이드레이션 스크립트 때문에
// 남겨두며, 제거하려면 미들웨어에서 요청별 nonce를 발급하는 방식으로 전환해야 한다.
const isDev = process.env.NODE_ENV !== 'production';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
              "style-src 'self' 'unsafe-inline'",
              // 업로드 이미지는 백엔드가 S3 URL(https://<bucket>.s3.ap-northeast-2.amazonaws.com/...)로 돌려준다.
              "img-src 'self' data: blob: https://*.s3.ap-northeast-2.amazonaws.com",
              "font-src 'self'",
              "connect-src 'self'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
            ].join('; '),
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/admin/api/v1/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_TARGET || 'http://localhost:8089'}/admin/api/v1/:path*`
      }
    ]
  }
}

export default nextConfig
