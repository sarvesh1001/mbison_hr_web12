/** @type {import('next').NextConfig} */
const nextConfig = {
    output: "standalone",
    transpilePackages: [
      "@mbison-hr/shared-types",
      "@mbison-hr/permissions",
      "@mbison-hr/api-client",
    ],
    async rewrites() {
      const authOrigin =
        process.env.AUTH_INTERNAL_URL || "http://mbison-auth:8081";
      const hrOrigin =
        process.env.HR_INTERNAL_URL || "http://mbison-hr-api:8082";
  
      return [
        { source: "/api/v1/auth/:path*", destination: `${authOrigin}/api/v1/auth/:path*` },
        { source: "/api/v1/platform/hr/:path*", destination: `${hrOrigin}/api/v1/platform/hr/:path*` },
        { source: "/api/v1/platform/:path*", destination: `${authOrigin}/api/v1/platform/:path*` },
        { source: "/api/v1/hr/:path*", destination: `${hrOrigin}/api/v1/hr/:path*` },
        { source: "/api/v1/attendance/:path*", destination: `${hrOrigin}/api/v1/attendance/:path*` },
        { source: "/api/v1/attendance-device/:path*", destination: `${hrOrigin}/api/v1/attendance-device/:path*` },
        { source: "/iclock/:path*", destination: `${hrOrigin}/iclock/:path*` },
      ];
    },
  };
  
  export default nextConfig;