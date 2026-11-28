/** @type {import('next').NextConfig} */
const nextConfig = {
    allowedDevOrigins: ['192.168.1.100'],
    cacheComponents: true,
    partialPrefetching: true,
    images: {
        remotePatterns: [{
            protocol: 'https',
            hostname: 'assets.nhle.com',
        }]
    }
}

module.exports = nextConfig
