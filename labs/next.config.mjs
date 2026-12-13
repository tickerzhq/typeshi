export default {
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [{source:"/:path*",headers:[
      {key:"X-Content-Type-Options",value:"nosniff"},
      {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
      {key:"Access-Control-Allow-Origin",value:"*"}
    ]}];
  }
};
