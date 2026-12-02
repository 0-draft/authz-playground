// Real systems that faced the same rules this playground adds one at a time.
//
// Every claim here is taken from the source it cites, which is the company's own
// engineering writing, a peer-reviewed paper, official documentation or a regulator's
// order. Code is quoted from those sources, shortened only where marked with "…".
// Self-reported adopter lists are named as such.
import type { L } from '../i18n';

export interface Case {
  id: string;
  org: string;
  /** Engine ids from this playground, or a plain name when the system is its own. */
  engines: string[];
  /** The requirement of this playground the case is an instance of. */
  rule?: 'R1' | 'R2' | 'R3' | 'R4' | 'default';
  title: L;
  problem: L;
  snippet?: string;
  how: L;
  fact?: L;
  /** A walkthrough moment that plays out the same rule. */
  scene?: string;
  sources: { label: string; url: string }[];
}

export const CASES: Case[] = [
  {
    id: 'google-drive',
    org: 'Google',
    engines: ['rebac'],
    rule: 'R2',
    title: {
      en: 'Drive: a file inherits who can see it from its folder',
      ja: 'Drive: ファイルを見られる人はフォルダから引き継がれる',
    },
    problem: {
      en: 'Drive, Calendar, Photos, YouTube, Maps and Cloud all need sharing that behaves the same way, checked in milliseconds, and never showing a file to someone who was just removed.',
      ja: 'Drive、Calendar、Photos、YouTube、Maps、Cloud のすべてで同じ振る舞いの共有を、数ミリ秒で、しかも「直前に外された人」に見せることなく判定したい。',
    },
    snippet: [
      '// user 10 owns readme',
      'doc:readme#owner@10',
      '// readme is in folder A',
      'doc:readme#parent@folder:A#...',
      '',
      '// viewer = direct ∪ editors',
      '//        ∪ viewers of the parent',
      'tuple_to_userset {',
      '  tupleset { relation: "parent" } …',
      '}',
    ].join('\n'),
    how: {
      en: 'Permissions are stored as relationship tuples, and a check is a graph search. The tuple_to_userset rule is this page’s folder-admin rule exactly: follow the document’s parent and ask the same question of the folder.',
      ja: '権限は関係タプルとして保存し、check はグラフ探索になる。tuple_to_userset の規則がこのページの「フォルダ管理者」のルールそのもので、document の parent を辿ってフォルダに同じ問いを投げる。',
    },
    fact: {
      en: 'From the 2019 paper: more than 2 trillion tuples, a peak of about 4.2 million checks per second (sampled in December 2018), 95th-percentile latency under 10 ms, and over 99.999% availability across the previous three years.',
      ja: '2019年の論文時点で、タプル数は2兆超、check のピークは毎秒約420万件 (2018年12月の計測)、95パーセンタイルのレイテンシは 10 ms 未満、可用性は直近3年間で 99.999% 超。',
    },
    scene: 'admin',
    sources: [
      {
        label: 'Zanzibar, USENIX ATC 2019',
        url: 'https://www.usenix.org/conference/atc19/presentation/pang',
      },
    ],
  },
  {
    id: 'netflix',
    org: 'Netflix',
    engines: ['rebac-cond'],
    rule: 'R3',
    title: {
      en: 'Relationships alone left new servers locked out, so conditions were added',
      ja: '関係だけでは新しいサーバーが締め出された。だから condition を足した',
    },
    problem: {
      en: 'Netflix application identities are attribute based: account, region, stack. Modelled purely as relationships, a new autoscaling group that had not yet been written into SpiceDB had no access its members needed.',
      ja: 'Netflix のアプリケーション ID は account、region、stack といった属性で決まる。純粋に関係だけで表すと、まだ SpiceDB に書き込まれていない新しい autoscaling group は、必要なアクセスを持てなかった。',
    },
    snippet: [
      'definition movie {',
      '  relation replicator: app with match_fine',
      '  permission replicate = replicator',
      '}',
      '// match_fine: the observed account, region and stack',
      '// must each be in the expected list',
    ].join('\n'),
    how: {
      en: 'The relationship still names who may replicate; a caveat checks the request’s attributes at check time. That is the ReBAC + Conditions engine on this page, and the reason classic ReBAC drops out at stage 3.',
      ja: '誰が replicate できるかは関係が決め、caveat が check 時にリクエストの属性を判定する。このページの ReBAC + Conditions そのもので、古典的な ReBAC がステージ3で脱落する理由でもある。',
    },
    fact: {
      en: 'Caveats shipped in SpiceDB as experimental in v1.14.0 (November 2022) and became generally available in v1.17.0 (March 2023). OpenFGA turned its equivalent, conditional tuples, on by default in v1.4.0 (December 2023).',
      ja: 'SpiceDB の caveat は v1.14.0 (2022年11月) で実験的に入り、v1.17.0 (2023年3月) で GA になった。OpenFGA は同等の conditional tuple を v1.4.0 (2023年12月) で既定で有効にした。',
    },
    scene: 'early',
    sources: [
      {
        label: 'Netflix TechBlog / AuthZed, 2023',
        url: 'https://authzed.com/blog/abac-on-spicedb-enabling-netflix-complex-identity-types',
      },
      {
        label: 'SpiceDB v1.17.0',
        url: 'https://github.com/authzed/spicedb/releases/tag/v1.17.0',
      },
    ],
  },
  {
    id: 'aws-verified-access',
    org: 'AWS',
    engines: ['cedar'],
    rule: 'R3',
    title: {
      en: 'Verified Access: who, from what device, from where',
      ja: 'Verified Access: 誰が、どの端末から、どこから',
    },
    problem: {
      en: 'Reaching an internal app without a VPN means the decision depends on the request itself: the user’s group, whether their email is verified, the device’s risk score.',
      ja: 'VPN なしで社内アプリに入れるなら、判定はリクエストそのものに依存する。所属グループ、メールが確認済みか、端末のリスクスコア。',
    },
    snippet: [
      'permit(principal, action, resource)',
      'when {',
      '  context.idc.groups has "c242c5b0-…"',
      '  && context.idc.user.email.verified == true',
      '  && context.jamf.risk == "LOW"',
      '};',
    ].join('\n'),
    how: {
      en: 'Everything the identity and device providers report arrives in context, the fourth argument of a Cedar request. The business-hours rule on this page is written the same way, as context.hour.',
      ja: 'ID プロバイダと端末管理が報告する情報はすべて、Cedar リクエストの4つ目の引数 context に入る。このページの営業時間の要件も context.hour として同じ形で書いている。',
    },
    fact: {
      en: 'With no policy attached, “all access requests will be blocked”. Cedar never allows by default, and a forbid overrides any permit.',
      ja: 'ポリシーが無ければ「すべてのアクセス要求がブロックされる」。Cedar は既定で許可することがなく、forbid は permit に必ず優先する。',
    },
    scene: 'early',
    sources: [
      {
        label: 'Verified Access example policies',
        url: 'https://docs.aws.amazon.com/verified-access/latest/ug/trust-data-iam-add-pol.html',
      },
      {
        label: 'Verified Access policies',
        url: 'https://docs.aws.amazon.com/verified-access/latest/ug/auth-policies.html',
      },
      {
        label: 'Cedar authorization docs',
        url: 'https://docs.cedarpolicy.com/auth/authorization.html',
      },
    ],
  },
  {
    id: 'airbnb',
    org: 'Airbnb',
    engines: ['rebac'],
    rule: 'R2',
    title: {
      en: 'Himeji: a guest may see where the listing is, because of a reservation',
      ja: 'Himeji: 予約があるからゲストは物件の場所を見られる',
    },
    problem: {
      en: 'After the move from a Rails monolith to services, permission checks lived in each presentation service, duplicated and drifting, with fan-out calls that cost latency and reliability.',
      ja: 'Rails のモノリスからサービス群へ移った結果、権限チェックが各プレゼンテーション層のサービスに散らばって重複し、ファンアウト呼び出しがレイテンシと信頼性を損ねた。',
    },
    snippet: [
      'LISTING:',
      '  LOCATION:',
      "    '#READ':",
      '      union:',
      '        - #OWNER',
      '        - LISTING : $id # RESERVATION @',
      '            Reference(RESERVATION : $reservationId # GUEST)',
    ].join('\n'),
    how: {
      en: 'A Zanzibar-style central check, called from the data services. Reading a listing’s location is allowed to its owner, or to the guest of a reservation on it: the check follows listing → reservation → guest, the same kind of walk as the folder-admin rule’s document → folder → admin.',
      ja: 'データサービスから呼ぶ Zanzibar 型の集中 check。物件の所在地を読めるのはオーナーか、その物件の予約のゲストである。check は物件 → 予約 → ゲストと辿り、「フォルダ管理者」のルールの document → folder → admin と同じ種類の探索になる。',
    },
    fact: {
      en: 'From 0 in March 2020 to 850k entities checked per second in March 2021, with 99.999% availability and 12 ms latency at the 99th percentile.',
      ja: '2020年3月の0から、2021年3月には毎秒85万エンティティを判定。可用性 99.999%、p99 レイテンシ 12 ms。',
    },
    scene: 'admin',
    sources: [
      {
        label: 'InfoQ, 2021',
        url: 'https://www.infoq.com/news/2021/05/airbnb-himeji',
      },
      {
        label: 'Airbnb Engineering, 2021',
        url: 'https://medium.com/airbnb-engineering/himeji-a-scalable-centralized-system-for-authorization-at-airbnb-341664924574',
      },
    ],
  },
  {
    id: 'uber',
    org: 'Uber',
    engines: ['CEL'],
    rule: 'R4',
    title: {
      en: 'When an ID is not enough: rules about the resource’s attributes',
      ja: 'ID だけでは足りない: リソースの属性で決まるルール',
    },
    problem: {
      en: 'Uber’s policies named actors and resources only by UUID, so “only staff in the payment’s region may see it” could not be written.',
      ja: 'Uber のポリシーは actor と resource を UUID でしか指せず、「その支払いの地域の担当者だけが見られる」が書けなかった。',
    },
    snippet:
      "resource.paymentType == 'credit card'\n  && actor.location == resource.paymentLocation",
    how: {
      en: 'Conditions in CEL over attributes of the actor and the resource. The public-document rule on this page is the simplest case of the same thing: a flag on the document, isPublic, decides the answer.',
      ja: 'actor と resource の属性に対する CEL の条件式。このページの「公開」のルールはその最も単純な例で、document の属性 isPublic が答えを決める。',
    },
    fact: {
      en: 'Adopted by 70 Uber services (July 2023).',
      ja: '70 の Uber サービスが採用 (2023年7月)。',
    },
    scene: 'public',
    sources: [
      {
        label: 'Uber Engineering, 2023',
        url: 'https://www.uber.com/blog/attribute-based-access-control-at-uber/',
      },
    ],
  },
  {
    id: 'gatekeeper',
    org: 'Kubernetes (Gatekeeper)',
    engines: ['rego'],
    title: {
      en: 'Rego is not only for users: rejecting a bad cluster change',
      ja: 'Rego はユーザー認可だけではない: 不正なクラスタ変更を拒否する',
    },
    problem: {
      en: 'Platform teams need every namespace to carry certain labels, and the thing being judged is a whole Kubernetes object, not a user and a document.',
      ja: 'プラットフォームチームは全 namespace に特定のラベルを付けさせたい。判定対象はユーザーと文書ではなく、Kubernetes のオブジェクト丸ごとである。',
    },
    snippet: [
      'violation[{"msg": msg, "details": {"missing_labels": missing}}] {',
      '  provided := {label | input.review.object.metadata.labels[label]}',
      '  required := {label | label := input.parameters.labels[_]}',
      '  missing := required - provided',
      '  count(missing) > 0',
      '  msg := sprintf("you must provide labels: %v", [missing])',
      '}',
    ].join('\n'),
    how: {
      en: 'Because input is arbitrary JSON, the same language judges an API call, a Kafka topic or a Kubernetes manifest. That breadth is why the Rego projection here reads like a general program.',
      ja: 'input が任意の JSON なので、同じ言語で API 呼び出しも Kafka のトピックも Kubernetes のマニフェストも判定できる。このページの Rego の射影が汎用プログラムのように見えるのはこの広さゆえ。',
    },
    fact: {
      en: 'OPA’s self-reported adopters include Goldman Sachs and Capital One for Kubernetes admission, and Netflix for access control across microservices.',
      ja: 'OPA の自己申告の採用企業一覧には、Kubernetes の admission で Goldman Sachs と Capital One、マイクロサービスのアクセス制御で Netflix が載っている。',
    },
    sources: [
      {
        label: 'Gatekeeper docs',
        url: 'https://open-policy-agent.github.io/gatekeeper/website/docs/howto',
      },
      {
        label: 'OPA ADOPTERS.md',
        url: 'https://github.com/open-policy-agent/opa/blob/main/ADOPTERS.md',
      },
    ],
  },
  {
    id: 'argocd',
    org: 'Argo CD',
    engines: ['casbin'],
    title: {
      en: 'Roles in a table: who may sync which app',
      ja: 'ロールを表で持つ: 誰がどのアプリを sync できるか',
    },
    problem: {
      en: 'A deployment tool needs SSO teams mapped to roles, and roles mapped to actions on projects, editable by operators as plain configuration.',
      ja: 'デプロイツールでは SSO のチームをロールに、ロールをプロジェクトへの操作に対応づけ、それを運用者が設定ファイルとして編集できる必要がある。',
    },
    snippet: [
      'p, my-org:team-alpha, applications, sync, my-project/*, allow',
      'g, my-org:team-beta, role:admin',
      'g, user@example.org, role:admin',
    ].join('\n'),
    how: {
      en: 'Argo CD’s RBAC syntax is based on Casbin’s: p rows are permissions, g rows are role membership. Roles and grouping are where it is strongest, which is why the folder-admin rule fits Casbin naturally here. Ownership is the awkward part: with resources passed as ids, every document needs its own owner row, regenerated whenever a document is added.',
      ja: 'Argo CD の RBAC 構文は Casbin をベースにしており、p 行が権限、g 行がロール所属。ロールとグルーピングは最も得意な領域で、このページでも「フォルダ管理者」のルールは Casbin で自然に書ける。苦手なのは所有関係のほうで、resource を ID で渡すと document ごとに owner の行が要り、document が増えるたびに表を作り直すことになる。',
    },
    fact: {
      en: 'Casbin’s self-listed adopters also include Harbor, Apache APISIX and the Backstage RBAC plugin.',
      ja: 'Casbin の自己申告の採用一覧には Harbor、Apache APISIX、Backstage の RBAC プラグインなども載っている。',
    },
    sources: [
      {
        label: 'Argo CD RBAC docs',
        url: 'https://argo-cd.readthedocs.io/en/stable/operator-manual/rbac/',
      },
      { label: 'Casbin adopters', url: 'https://casbin.apache.org/docs/adopters' },
    ],
  },
  {
    id: 'first-american',
    org: 'First American Financial',
    engines: [],
    rule: 'default',
    title: {
      en: 'What a missing check costs: 800 million documents behind a number in a URL',
      ja: 'チェックが無いと何が起きるか: URL の番号を変えるだけで 8億件の書類',
    },
    problem: {
      en: 'Title and escrow document images going back to 2003 could be read by anyone who replaced the document number in a page’s URL with another one. The flaw had been found internally months earlier and not fixed.',
      ja: '2003年以降の権原・エスクロー関連の書類画像が、ページの URL にある書類番号を別の番号に書き換えるだけで誰でも読めた。この欠陥は数か月前に社内で見つかっていたが、修正されていなかった。',
    },
    how: {
      en: 'Every engine on this page answers Carol’s delete request with deny, because nothing grants it. An authorization layer is what makes “nothing says yes” the default answer.',
      ja: 'このページのエンジンは、Carol の削除要求にすべて deny を返す。許可する規則が何もないからである。「誰も許可していなければ拒否」を既定にするのが認可レイヤーの役目である。',
    },
    fact: {
      en: 'The SEC settled with the company in June 2021 for a $487,616 penalty. Broken access control has been #1 in the OWASP Top 10 since the 2021 edition, and still is in 2025.',
      ja: 'SEC は 2021年6月に 487,616 ドルの制裁金で和解した。アクセス制御の不備は 2021年版から OWASP Top 10 の1位で、2025年版でも1位のままである。',
    },
    scene: 'delete',
    sources: [
      {
        label: 'SEC press release, 2021',
        url: 'https://www.sec.gov/newsroom/press-releases/2021-102',
      },
      {
        label: 'SEC order, 2021',
        url: 'https://www.sec.gov/litigation/admin/2021/34-92176.pdf',
      },
      {
        label: 'OWASP A01:2025',
        url: 'https://top10.owasp.org/2025/A01_2025-Broken_Access_Control',
      },
    ],
  },
];
