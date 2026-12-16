/**
 * The setup code the Join the network page shares: the site author's
 * server, Offline Inbox node and options, made in Ratspeak (Settings →
 * Network → Share setup). The page shows what it holds by decoding this
 * very string, and the QR is drawn from it at build time
 * (config/setupQrPlugin.ts), so all three always agree.
 */
export const NETWORK_SETUP_CODE =
  "ratspeak://setup?v=1&d=eyJzIjpbeyJoIjoiODkuMTI3LjIxNy4xODIiLCJwIjo0MjQyLCJuIjoidGVtYSJ9XSwiaSI6eyJtIjoibWFudWFsIiwibiI6ImM4ZWMwMmM0OWJmMDdjZmIwZDFjN2UxMTAzOTJjODcyIiwibm4iOiJGYW1pbHkgTWFpbCJ9LCJrIjp0cnVlLCJtIjp0cnVlfQ";
