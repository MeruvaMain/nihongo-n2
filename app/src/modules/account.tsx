// Trang tài khoản: đăng nhập, tạo tài khoản, quên mật khẩu, xác nhận mail, quản lý dữ liệu của mình.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Page } from '../components';
import { LandmarkView } from '../landmarks';
import { checkVerified, confirmMail, deleteAccount, errorText, resendMail, resetPassword, sendReset, signIn, signOutHere, signUp, sync, useAccount } from '../lib/account';
import { go, useApp } from '../lib/app-context';
import { downloadBackup } from '../lib/backup';
import { landmarkOf } from '../lib/landmarks';
import { doneMailLink, mailLink } from '../lib/mail-link';

/** Người mới chọn học trước, đăng nhập sau: không hỏi lại. */
export const SKIP = 'account-skip';

export function AccountPage({ view }: { view?: string }) {
  const a = useAccount();
  if (a.status === 'off')
    return (
      <Page title="Tài khoản" back="">
        <section className="card">Phần tài khoản chưa được bật. Tiến độ của bạn vẫn lưu trên máy này.</section>
      </Page>
    );
  if (view === 'mail' && mailLink()) return <FromMail />;
  if (a.status === 'loading') return <Shell title="Tài khoản"><p className="muted center">Đang mở tài khoản…</p></Shell>;
  if (a.status === 'unverified') return <Verify email={a.email!} />;
  if (a.status === 'ask-merge' || a.status === 'ask-foreign') return <Choose foreign={a.status === 'ask-foreign'} email={a.email!} />;
  if (a.status === 'in') return <Mine />;
  if (view === 'forgot') return <Forgot />;
  return view === 'new' ? <Register key="new" /> : <Login key="in" />;
}

function Shell({ title, children }: { title: string; children: ReactNode }) {
  const { settings, today } = useApp();
  return (
    <Page title={title} back="">
      <section className="card account">
        {settings.pictures && <LandmarkView l={landmarkOf(settings.landmark, today)} />}
        {children}
      </section>
    </Page>
  );
}

/** Chạy một việc: khóa nút trong lúc chờ, hiện lỗi dễ hiểu. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await f();
    } catch (e) {
      if (alive.current) setError(errorText(e));
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

const ErrorLine = ({ text }: { text: string }) => (text ? <p className="banner warn" role="alert">{text}</p> : null);

function Password({ label, value, onChange, fresh, hint }: { label: string; value: string; onChange: (v: string) => void; fresh?: boolean; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <label className="input">
      <span>{label}</span>
      <span className="input-row">
        <input
          type={show ? 'text' : 'password'}
          name="password"
          required
          minLength={fresh ? 8 : undefined}
          maxLength={200}
          autoComplete={fresh ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className="btn ghost small" aria-pressed={show} onClick={() => setShow(!show)}>
          {show ? 'Ẩn' : 'Hiện'}
        </button>
      </span>
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}
const Email = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <label className="input">
    <span>Email</span>
    <input type="email" name="email" required maxLength={200} autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} />
  </label>
);

function Tabs({ on }: { on: 'in' | 'new' }) {
  return (
    <div className="paces two">
      <a className={`btn ${on === 'in' ? 'primary' : ''}`} href="#/account" aria-current={on === 'in' ? 'page' : undefined}>
        Đăng nhập
      </a>
      <a className={`btn ${on === 'new' ? 'primary' : ''}`} href="#/account/new" aria-current={on === 'new' ? 'page' : undefined}>
        Tạo tài khoản
      </a>
    </div>
  );
}

/** Lối đi không cần tài khoản: luôn có, để không chặn việc học. */
function Later() {
  return (
    <button
      type="button"
      className="btn ghost block"
      onClick={() => {
        localStorage.setItem(SKIP, '1');
        go('/');
      }}
    >
      Học luôn, chưa cần tài khoản
    </button>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(() => signIn(email.trim(), password));
  };
  return (
    <Shell title="Đăng nhập">
      <Tabs on="in" />
      <form onSubmit={submit}>
        <Email value={email} onChange={setEmail} />
        <Password label="Mật khẩu" value={password} onChange={setPassword} />
        <ErrorLine text={error} />
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Đang vào…' : 'Đăng nhập'}
        </button>
      </form>
      <p className="center small">
        <a href="#/account/forgot">Quên mật khẩu?</a>
      </p>
      <Later />
    </Shell>
  );
}

function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const { busy, error, setError, run } = useAction();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const mail = email.trim();
    if (password.toLowerCase() === mail.toLowerCase() || password.toLowerCase() === mail.split('@')[0].toLowerCase() || /^(.)\1*$/.test(password) || /^(12345678|password|matkhau)/i.test(password))
      return setError('Mật khẩu này dễ đoán quá. Bạn chọn mật khẩu khác nhé.');
    void run(() => signUp(name.trim(), mail, password));
  };
  return (
    <Shell title="Tạo tài khoản">
      <Tabs on="new" />
      <form onSubmit={submit}>
        <label className="input">
          <span>Tên gọi</span>
          <input name="name" required maxLength={60} autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <Email value={email} onChange={setEmail} />
        <Password label="Mật khẩu" value={password} onChange={setPassword} fresh hint="Ít nhất 8 ký tự, không dùng chung với nơi khác." />
        <label className="agree">
          <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span className="small">
            Mình đồng ý cho lưu tên, email và tiến độ học như trong <a href="#/privacy">Quyền riêng tư</a>.
          </span>
        </label>
        <ErrorLine text={error} />
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Đang tạo…' : 'Tạo tài khoản'}
        </button>
      </form>
      <p className="small muted center">Tiến độ đang có trên máy này sẽ được đưa vào tài khoản.</p>
      <Later />
    </Shell>
  );
}

function Forgot() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();
  return (
    <Shell title="Lấy lại mật khẩu">
      {sent ? (
        <>
          <p>
            Nếu <b>{email.trim()}</b> có tài khoản, mail đặt lại mật khẩu sẽ tới trong vài phút. Không thấy thì xem mục Thư rác.
          </p>
          <a className="btn primary block center" href="#/account">
            Về đăng nhập
          </a>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              // email không có tài khoản cũng trả lời y hệt, để không ai dò được ai đã đăng ký
              await sendReset(email.trim());
              setSent(true);
            });
          }}
        >
          <Email value={email} onChange={setEmail} />
          <ErrorLine text={error} />
          <button className="btn primary block" disabled={busy}>
            {busy ? 'Đang gửi…' : 'Gửi mail đặt lại mật khẩu'}
          </button>
          <p className="center small">
            <a href="#/account">Về đăng nhập</a>
          </p>
        </form>
      )}
    </Shell>
  );
}

/** Mở từ link trong mail: xác nhận email, hoặc đặt mật khẩu mới. */
function FromMail() {
  const [link] = useState(mailLink);
  const { busy, error, run } = useAction();
  const [password, setPassword] = useState('');
  const [elsewhere, setElsewhere] = useState(link?.kind === 'opened');
  const started = useRef(false);
  const leave = () => {
    doneMailLink();
    go('/account');
  };
  useEffect(() => {
    if (link?.kind !== 'email' || started.current) return;
    started.current = true; // mã chỉ dùng được một lần
    void run(async () => ((await confirmMail(link.token)) ? leave() : setElsewhere(true)));
  }, []);
  if (link?.kind === 'recovery')
    return (
      <Shell title="Đặt mật khẩu mới">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await resetPassword(link.token, password);
              leave();
            });
          }}
        >
          <Password label="Mật khẩu mới" value={password} onChange={setPassword} fresh hint="Ít nhất 8 ký tự, không dùng chung với nơi khác." />
          <ErrorLine text={error} />
          <button className="btn primary block" disabled={busy}>
            {busy ? 'Đang lưu…' : 'Lưu mật khẩu'}
          </button>
        </form>
        <button className="btn ghost block" onClick={() => (doneMailLink(), go('/account/forgot'))}>
          Xin mail mới
        </button>
      </Shell>
    );
  const bad = link?.kind === 'expired' ? 'Link này đã hết hạn hoặc đã dùng rồi. Nếu bạn đã xác nhận trước đó thì cứ đăng nhập bình thường.' : error;
  return (
    <Shell title="Xác nhận email">
      {bad ? <ErrorLine text={bad} /> : elsewhere ? <p className="center">Email đã xác nhận xong. Bạn quay lại app đang mở, hoặc đăng nhập ở đây.</p> : <p className="center muted">Đang xác nhận…</p>}
      {(bad || elsewhere) && (
        <button className="btn primary block" onClick={leave}>
          Đăng nhập
        </button>
      )}
    </Shell>
  );
}

function Verify({ email }: { email: string }) {
  const { busy, error, setError, run } = useAction();
  const [wait, setWait] = useState(60);
  const [note, setNote] = useState('');
  useEffect(() => {
    const i = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    // bấm link trong mail xong quay lại app là vào luôn, không phải bấm gì thêm
    let n = 0;
    let last = Date.now();
    const look = () => {
      // thưa thôi: máy chủ giới hạn số lần thử đăng nhập
      if (document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - last < 8000) return;
      last = Date.now();
      void checkVerified().catch(() => {});
    };
    const i = setInterval(() => (++n <= 20 ? look() : clearInterval(i)), 15000);
    addEventListener('focus', look);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(i);
      removeEventListener('focus', look);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  return (
    <Shell title="Xác nhận email">
      <p className="center">
        Mình đã gửi một mail tới
        <br />
        <b className="mail">{email}</b>
      </p>
      <p className="center muted small">Mở mail và bấm vào link để xác nhận. Không thấy thì xem mục Thư rác. Nếu từng đăng ký email này rồi, bạn đăng nhập hoặc lấy lại mật khẩu nhé.</p>
      <ErrorLine text={error} />
      {note && !error && <p className="banner" role="status">{note}</p>}
      <button
        className="btn primary block"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            setNote('');
            if (!(await checkVerified())) setError('Email chưa được xác nhận. Bạn bấm vào link trong mail rồi thử lại nhé.');
          })
        }
      >
        Mình đã bấm link
      </button>
      <button
        className="btn block"
        disabled={busy || wait > 0}
        onClick={() =>
          void run(async () => {
            await resendMail();
            setWait(60);
            setNote('Đã gửi lại mail.');
          })
        }
      >
        {wait ? `Gửi lại mail sau ${wait} giây` : 'Gửi lại mail'}
      </button>
      <button className="btn ghost block" disabled={busy} onClick={() => void run(() => signOutHere(true))}>
        Dùng email khác
      </button>
      <Later />
    </Shell>
  );
}

function Choose({ foreign, email }: { foreign: boolean; email: string }) {
  const { busy, run } = useAction();
  const { error, syncing } = useAccount();
  const off = busy || !!syncing;
  return (
    <Shell title="Chọn tiến độ">
      <p>
        {foreign ? (
          <>
            Máy này đang giữ tiến độ của <b>một tài khoản khác</b>. Để không lẫn dữ liệu của hai người, cần xóa phần đó khỏi máy trước khi dùng <b className="mail">{email}</b>.
          </>
        ) : (
          <>
            Tài khoản <b className="mail">{email}</b> đã có tiến độ, và máy này cũng có tiến độ riêng. Bạn muốn dùng thế nào?
          </>
        )}
      </p>
      <ErrorLine text={error ?? ''} />
      {!foreign && (
        <button className="btn primary block" disabled={off} onClick={() => void run(() => sync('merge'))}>
          Gộp cả hai
        </button>
      )}
      <button
        className={`btn block ${foreign ? 'primary' : ''}`}
        disabled={off}
        onClick={() => confirm('Tiến độ đang có trên máy này sẽ bị xóa, phần chưa lưu lên tài khoản sẽ mất. Tiếp tục?') && void run(() => sync('theirs'))}
      >
        Chỉ dùng tiến độ của tài khoản này
      </button>
      <button className="btn ghost block" disabled={off} onClick={() => void run(() => signOutHere(true))}>
        Đăng xuất, giữ nguyên máy
      </button>
    </Shell>
  );
}

function ago(ts: number) {
  const m = Math.round((Date.now() - ts) / 60000);
  return m < 1 ? 'vừa xong' : m < 60 ? `${m} phút trước` : new Date(ts).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

function Mine() {
  const a = useAccount();
  const { busy, error, run } = useAction();
  const [note, setNote] = useState('');
  const [closing, setClosing] = useState(false);
  const [password, setPassword] = useState('');
  const leave = async () => {
    if (await signOutHere()) return go('/account');
    if (confirm('Chưa lưu được phần học mới nhất lên tài khoản. Vẫn đăng xuất thì phần đó sẽ mất. Đăng xuất?')) {
      await signOutHere(true);
      go('/account');
    }
  };
  return (
    <Page title="Tài khoản" back="">
      <section className="card">
        <b>{a.name || 'Tài khoản của bạn'}</b>
        <div className="muted small mail">{a.email}</div>
        <div className="field">
          <span className="grow">
            {a.syncing ? 'Đang lưu tiến độ…' : a.error ? 'Chưa lưu được' : a.syncedAt ? 'Tiến độ đã lưu' : 'Chưa lưu tiến độ'}
            {a.syncedAt && !a.syncing && <span className="small muted"> – {a.error ? 'lần trước ' : ''}{ago(a.syncedAt)}</span>}
          </span>
          <button className="btn small" disabled={busy || a.syncing} onClick={() => void sync()}>
            Lưu ngay
          </button>
        </div>
        <ErrorLine text={a.error ?? ''} />
        <p className="small muted">App tự lưu sau mỗi phần học. Đăng nhập trên máy khác là học tiếp được ngay.</p>
      </section>
      <section className="card">
        <b>Bảo mật và dữ liệu</b>
        <div className="stack account-actions">
          <button
            className="btn"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await sendReset(a.email!);
                setNote('Đã gửi mail đổi mật khẩu.');
              })
            }
          >
            Đổi mật khẩu qua mail
          </button>
          <button className="btn" onClick={() => void downloadBackup().then(() => setNote('Đã tải file dữ liệu của bạn.'))}>
            Tải dữ liệu của mình
          </button>
          <button className="btn" disabled={busy} onClick={() => void run(leave)}>
            {busy && !closing ? 'Đang xử lý…' : 'Đăng xuất'}
          </button>
        </div>
        {note && <p className="banner" role="status">{note}</p>}
        {!closing && <ErrorLine text={error} />}
        <p className="small muted">
          Đăng xuất sẽ lưu nốt rồi xóa tiến độ khỏi máy này, để người dùng máy sau không xem được. <a href="#/privacy">Quyền riêng tư</a>
        </p>
      </section>
      <section className="card">
        {closing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await deleteAccount(password);
                go('/account');
              });
            }}
          >
            <b>Xóa tài khoản</b>
            <p className="small">Tên, email và toàn bộ tiến độ trong database sẽ bị xóa hẳn, không lấy lại được. Tiến độ trên máy này vẫn còn.</p>
            <Password label="Nhập mật khẩu để xác nhận" value={password} onChange={setPassword} />
            <ErrorLine text={error} />
            <div className="row">
              <button type="button" className="btn grow" onClick={() => setClosing(false)}>
                Thôi
              </button>
              <button className="btn danger grow" disabled={busy}>
                {busy ? 'Đang xóa…' : 'Xóa hẳn'}
              </button>
            </div>
          </form>
        ) : (
          <button className="btn danger" onClick={() => setClosing(true)}>
            Xóa tài khoản…
          </button>
        )}
      </section>
    </Page>
  );
}

export function PrivacyPage() {
  return (
    <Page title="Quyền riêng tư" back="">
      <section className="card prose">
        <h3>Khi chưa đăng nhập</h3>
        <p>Mọi thứ nằm trên máy của bạn. App không gửi gì đi.</p>
        <h3>Khi có tài khoản, app lưu</h3>
        <ul>
          <li>Tên gọi và email bạn điền.</li>
          <li>Tiến độ học: thẻ đã ôn, bài đã làm, từ đã lưu, cài đặt.</li>
          <li>Mật khẩu do Supabase giữ ở dạng đã mã hóa một chiều. App và người làm app không đọc được.</li>
          <li>Supabase tự ghi địa chỉ mạng và loại trình duyệt lúc đăng nhập để chống dò mật khẩu.</li>
        </ul>
        <h3>Lưu ở đâu, ai xem được</h3>
        <ul>
          <li>Lưu trên Supabase, máy chủ đặt ở Singapore. Mail xác nhận đi qua một dịch vụ gửi mail, dịch vụ này thấy email của bạn. Đường truyền và nơi lưu đều được mã hóa.</li>
          <li>Người dùng khác không xem được dữ liệu của bạn. Database chỉ mở đúng ngăn của tài khoản đã xác nhận mail.</li>
          <li>Người quản lý app xem được tên, email và tiến độ trong trang quản trị, chỉ dùng để vận hành app.</li>
          <li>Không bán, không quảng cáo, không gắn công cụ theo dõi.</li>
        </ul>
        <h3>Quyền của bạn</h3>
        <ul>
          <li>Tải toàn bộ dữ liệu của mình về máy.</li>
          <li>Xóa tài khoản bất cứ lúc nào trong trang Tài khoản. Dữ liệu bị xóa khỏi database ngay.</li>
        </ul>
      </section>
    </Page>
  );
}
