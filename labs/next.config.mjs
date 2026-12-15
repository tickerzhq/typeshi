// Pages with a Markdown twin: the same path with Accept: text/markdown gets /md/<path>.
// beforeFiles, because static pages are served before ordinary rewrites are tried.
const twins = [["/", "/md"], ["/methods", "/md/methods"], ["/inheritance", "/md/inheritance"], ["/quant", "/md/quant"]];
const markdown = [{type: "header", key: "accept", value: "(.*)text/markdown(.*)"}];
export default {
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    return {beforeFiles: twins.map(([source, destination]) => ({source, destination, has: markdown}))};
  },
  async headers() {
    return [
      {source:"/:path*",headers:[
        {key:"X-Content-Type-Options",value:"nosniff"},
        {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
        {key:"Access-Control-Allow-Origin",value:"*"}
      ]},
      ...twins.map(([source]) => ({source, headers: [{key: "Vary", value: "Accept"}]})),
    ];
  }
};
