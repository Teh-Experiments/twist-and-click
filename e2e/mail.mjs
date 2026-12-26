// A mail server that delivers nothing: it keeps every email in memory for the
// end-to-end tests to read, so they can follow the links the school sends.
//
//   node e2e/mail.mjs <smtp port> <http port>
//
// GET http://127.0.0.1:<http port>/ answers [{ to: [address], source }], oldest first.
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'node:net';

const [smtpPort = '2526', httpPort = '8026'] = process.argv.slice(2);
const emails = [];

createServer((socket) => {
  let buffer = '';
  let to = [];
  let reading = false;
  const say = (line) => socket.write(`${line}\r\n`);

  /** One command, or false when what has arrived is not a whole one yet. */
  const next = () => {
    if (reading) {
      const end = buffer.indexOf('\r\n.\r\n');
      if (end < 0) return false;
      // A line that starts with a dot is sent with two.
      emails.push({ to, source: buffer.slice(0, end).replace(/^\.\./gm, '.') });
      buffer = buffer.slice(end + 5);
      reading = false;
      to = [];
      say('250 Kept');
      return true;
    }
    const end = buffer.indexOf('\r\n');
    if (end < 0) return false;
    const line = buffer.slice(0, end);
    buffer = buffer.slice(end + 2);
    const command = line.slice(0, 4).toUpperCase();
    if (command === 'RCPT') to.push(/<([^>]+)>/.exec(line)?.[1].toLowerCase() ?? '');
    if (command === 'RSET') to = [];
    if (command === 'DATA') {
      reading = true;
      say('354 Go on, end with a dot');
    } else if (command === 'QUIT') {
      say('221 Bye');
      socket.end();
    } else {
      say('250 OK');
    }
    return true;
  };

  socket.setEncoding('utf8');
  socket.on('data', (chunk) => {
    buffer += chunk;
    while (next());
  });
  socket.on('error', () => socket.destroy());
  say('220 Mailbox of the end-to-end tests');
}).listen(Number(smtpPort), '127.0.0.1');

createHttpServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify(emails));
}).listen(Number(httpPort), '127.0.0.1', () =>
  console.log(`Emails on http://127.0.0.1:${httpPort}`),
);
