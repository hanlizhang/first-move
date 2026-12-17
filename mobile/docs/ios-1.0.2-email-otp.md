# iOS 1.0.2 邮箱验证码验收

本次只准备代码和模板。生产配置未变，尚未进行真机验收。版本号与构建号在后续发布准备时另行确认。

## Supabase 配置差异

2026-12-17 只读核对了 Auth 后台。任何调整都先在隔离的测试项目完成。生产变更需另行批准。先备份两份线上正文、主题和 URL 配置。

| 项目 | 现状 | 待批准的变更 |
| --- | --- | --- |
| URL Configuration → Redirect URLs | 已有 `firstmove://auth/callback`、`https://firstmovestartsmall.com/auth/callback` 和本地开发回调 | 仅新增精确的 `firstmove://auth/ios-otp`，无尾斜杠、查询参数或通配符 |
| Confirm sign up | 主题为 `Confirm your email address` | 保留主题，使用[注册邮件正文](../../docs/release/emails/confirm-signup.html) |
| Magic link or OTP | 主题为 `Your sign-in link` | 保留主题，使用[登录邮件正文](../../docs/release/emails/magic-link.html) |
| Site URL、Supabase 项目与认证设置 | 站点为 `https://firstmovestartsmall.com`。允许注册、确认邮箱及邮件链接/验证码均开启。当前为 8 位，邮件有效期 3600 秒 | 保持原值，不改密钥、频率限制、Reauthentication 模板、数据库或删除服务 |

两个 HTML 文件均为完整正文，只在原来的 Web 分支和默认链接分支之间插入以下内容。实际线上主题与早期 Web 文档的建议值不同。保留主题可让旧版收到原邮件，因此新用户也可能看到带有 “link” 字样的邮件主题，应按正文输入验证码。

```html
{{ else if eq .RedirectTo "firstmove://auth/ios-otp" }}
<p>Enter this code in First Move. 请在 First Move 中输入验证码。</p>
<p><strong>{{ .Token }}</strong></p>
<p>Do not share this code. 请勿向他人透露验证码。</p>
```

[Supabase 的跳转规则](https://supabase.com/docs/guides/auth/redirect-urls)同样适用于用作[邮件模板变量](https://supabase.com/docs/guides/auth/auth-email-templates)的地址。若未加入白名单，可能回退至 Site URL，误发链接。新地址仅用于选择正文，无需新增 App 路由。验收时先检查精确地址，再分别检查两种邮件的实际正文。测试 Web 时，测试项目可将 Web 条件替换为批准的测试站点回调。

| 请求来源 | 预期正文 |
| --- | --- |
| Web 的原回调 | 原 Web 验证码，无登录链接 |
| iOS 1.0.2 登录或删除前验证 | 中英文提示和一个验证码，无验证链接、隐藏链接或 TokenHash |
| iOS 1.0.0 / 1.0.1，以及其他原有目的地 | 原来的 ConfirmationURL 链接，无验证码 |

## 认证和删号边界

- 新邮箱与老账号使用同一个项目和 [email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless)。登录允许注册。验证码按字符串处理，支持 6 至 10 位，保留前导零。重发倒计时 60 秒，仍受服务端限流。仅普通登录通过原有 Supabase 客户端写入安全存储，之后沿用在线用户核验、隔离和同步流程。
- 删除前只能向当前账号邮箱发码，禁止创建用户。独立的内存客户端执行 `verifyOtp`，不写 Keychain、不更换主账号。验证返回的 UUID 和邮箱必须匹配。确认时再次核对主会话 UUID，只把新会话的 bearer 交给原删除接口。验证码和认证头均不得进入日志或验收材料。
- [Supabase 验证码处理](https://github.com/supabase/auth/blob/master/internal/api/verify.go)使用 OTP 认证方法。[现有服务端](../../src/lib/account-deletion.ts)核验用户及声明，要求同一非匿名 authenticated UUID。只接受 `otp`、`magiclink`、`email/signup` 的整数秒 AMR 时间戳，年龄为 0 至 300 秒，含两端。邮件有效期与这 5 分钟无关。刷新或新的 `iat` 不延长窗口。验证成功本身不会发起删除。
- 仅精确输入 `DELETE MY ACCOUNT` 并点击永久删除后提交。403 要求重新验证并重新输入。仅 202 且状态为 `in_progress` 才进入原清理流程，保留其他 UUID 和访客数据。

## 自动化检查

安装仓库根目录与 mobile 各自的依赖后，在仓库根目录执行。无需连接 Supabase 或收发邮件。

```sh
npm --prefix mobile run lint
npm --prefix mobile run type-check
npm --prefix mobile test
npm --prefix mobile run test:otp-contract
node --test src/lib/auth-flow.test.ts src/lib/account-deletion.test.ts
```

SDK 测试使用内存存储和模拟 HTTP。跨端测试将移动端请求交给真实的删除处理函数，模拟 Supabase 已验证的身份、RPC 和 worker。模板检查覆盖分支及变量。实发邮件、实际签发的 AMR 和真机安全存储仍需下列验收。

## 真机验收清单

在获批的非生产环境使用自有测试邮箱、虚构任务和专用测试账号。在旧版只能访问生产环境时，等另行批准后再验证旧版实发邮件。不要对生产账号发起删除。记录版本、语言、模板分支、状态码和结果即可。

1. **首次注册**。在 iPhone 先用访客模式创建一条任务。切到设置，使用从未注册的邮箱发码，核对注册邮件只有验证码。输错一次再输入最新正确码，核对只创建一个 UUID，空账号须显式选择 Start fresh，访客任务未合并。强退重开并切换中英文，再用相同邮箱登录，核对 UUID 不变。
2. **已有账号和隔离**。先在 Web 的账号 A 创建测试任务，再在 iPhone 以 A 登录。核对原 UUID、任务与同步结果。杀进程重开，等待会话刷新，确认仍为 A。登出后进入访客、再登录 B，检查 A 的数据不可见。切回 A，核对原数据。升级前已有的 1.0.1 会话也应正常恢复。
3. **Outlook / Microsoft 365**。保留 Safe Links 和邮件预取，用未注册和已确认地址各测一次。在电脑或 Outlook 打开邮件预览，确认没有登录 URL，回到手机粘贴最新验证码。检查前导零、错码、重用、按测试项目有效期过期、断网重试、限流、倒计时后重发和切换邮箱清空。切换语言后提示应随之更新。用 VoiceOver 和小屏键盘检查输入与提交。
4. **兼容矩阵**。在 1.0.0 和 1.0.1 各用新、老邮箱验证链接仍能打开原 App 并完成登录。旧版删除前重验仍收到链接，重验后选择保留账号。Web 用新、老邮箱确认仍是原验证码并能登录。分开测试各端，避免后一次发码作废前一次凭据。
5. **删号拒绝路径**。在专用测试账号上先等待登录超出 5 分钟。确认只能向当前账号发码。错码、过期码、取消、切换账号均不能提交。验码后检查服务端实际验证到的 AMR 方法和年龄，不保存令牌。输错确认串应禁用提交。验证后等超过 300 秒，确认即使主会话刷新也返回 403，必须重新验码，账号、会话和队列仍在。
6. **删号成功路径**。仅在明确可删除的非生产账号上重新发码并验证，5 分钟内精确输入确认串并点击永久删除。检查 202、原有请求队列与 worker 的最终结果、本机仅清理目标 UUID 并退出。重启核对访客和 B 的数据仍在。若无法批准真实删除，可在隔离测试中用错误确认串直接探测服务端，新的有效 AMR 应返回 400，超时应返回 403，均不得创建删除请求。

若新端收到链接、旧端收不到链接或 AMR 不匹配，暂停上线并检查配置，保留原安全要求。发布前回滚时，先停用测试版本，再恢复两份备份正文与原白名单。已分发依赖验证码的版本仍在使用时，保留新分支直至有兼容替代方案。
