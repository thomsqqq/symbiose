// Luau support for CodeMirror: a tokenizer that knows Luau's additions over
// Lua (continue, type annotations, compound assignment, interpolated strings,
// binary and separated numbers) and a completion source for Roblox and
// executor globals.

import { StreamLanguage, type StreamParser } from "@codemirror/language";
import {
  completeAnyWord,
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { tags as t } from "@lezer/highlight";

const KEYWORDS = new Set(
  "and break continue do else elseif end export for function if in local not or repeat return then type until while".split(" "),
);
const ATOMS = new Set(["true", "false", "nil"]);
const TYPES = new Set("number string boolean any nil never unknown thread buffer vector".split(" "));

const LUA_GLOBALS =
  "print warn error assert pcall xpcall select pairs ipairs next tostring tonumber typeof require setmetatable getmetatable rawget rawset rawequal rawlen unpack loadstring newproxy gcinfo tick time wait spawn delay".split(
    " ",
  );
const ROBLOX_GLOBALS =
  "game workspace script shared _G Instance Vector3 Vector2 CFrame Color3 UDim UDim2 Enum Rect Ray Region3 TweenInfo NumberRange NumberSequence ColorSequence BrickColor Random DateTime task math string table coroutine os debug bit32 utf8 buffer".split(
    " ",
  );
const EXECUTOR_GLOBALS =
  "getgenv getrenv getsenv gethui getgc getinstances getnilinstances getscripts getloadedmodules getconnections getrawmetatable setrawmetatable setreadonly isreadonly hookfunction hookmetamethod getnamecallmethod setnamecallmethod newcclosure iscclosure islclosure checkcaller cloneref compareinstances getcallingscript decompile setclipboard readfile writefile appendfile isfile isfolder makefolder listfiles delfile delfolder loadfile request identifyexecutor queue_on_teleport gethiddenproperty sethiddenproperty setfpscap getfpscap firesignal fireclickdetector firetouchinterest fireproximityprompt mouse1click mouse1press mouse1release keypress keyrelease Drawing WebSocket crypt".split(
    " ",
  );
const BUILTINS = new Set([...LUA_GLOBALS, ...ROBLOX_GLOBALS, ...EXECUTOR_GLOBALS]);

interface LuauState {
  /** Inside a long bracket: `]` + this many `=` + `]` ends it */
  long: { level: number; kind: "comment" | "string" } | null;
  depth: number;
  /** Last significant token, used to tell `x: number` from `obj:Method()` */
  prev: string;
}

function readLong(stream: { match(p: RegExp | string): unknown; skipToEnd(): void; next(): unknown; eol(): boolean }, state: LuauState) {
  const close = "]" + "=".repeat(state.long!.level) + "]";
  while (!stream.eol()) {
    if (stream.match(close)) {
      const kind = state.long!.kind;
      state.long = null;
      return kind;
    }
    stream.next();
  }
  return state.long!.kind;
}

const parser: StreamParser<LuauState> = {
  name: "luau",
  startState: () => ({ long: null, depth: 0, prev: "" }),

  token(stream, state) {
    if (state.long) return readLong(stream, state);
    if (stream.eatSpace()) return null;

    if (stream.match("--")) {
      const open = stream.match(/^\[(=*)\[/) as RegExpMatchArray | null;
      if (open) {
        state.long = { level: open[1].length, kind: "comment" };
        return readLong(stream, state);
      }
      stream.skipToEnd();
      return "comment";
    }

    const long = stream.match(/^\[(=*)\[/) as RegExpMatchArray | null;
    if (long) {
      state.long = { level: long[1].length, kind: "string" };
      return readLong(stream, state);
    }

    const ch = stream.peek()!;

    if (ch === '"' || ch === "'" || ch === "`") {
      stream.next();
      let escaped = false;
      while (!stream.eol()) {
        const c = stream.next();
        if (c === ch && !escaped) break;
        escaped = !escaped && c === "\\";
      }
      state.prev = "string";
      return "string";
    }

    if (stream.match(/^0[xX][\da-fA-F_]+|^0[bB][01_]+|^\d[\d_]*(\.\d[\d_]*)?([eE][+-]?\d+)?|^\.\d[\d_]*([eE][+-]?\d+)?/)) {
      state.prev = "number";
      return "number";
    }

    const word = stream.match(/^[A-Za-z_][\w]*/) as RegExpMatchArray | null;
    if (word) {
      const name = word[0];
      const before = state.prev;
      state.prev = name;
      const call = /^\s*[({"'`]/.test(stream.string.slice(stream.pos));
      if (before === "." || before === ":" || before === "::" || before === "->") {
        // `x: number`, `): string` and `:: T` are types; `a.b` and `a:b()` are members.
        if (before !== "." && !call && (TYPES.has(name) || before !== ":")) return "type";
        if (before === ":" && !call && /^[A-Z]/.test(name)) return "type";
        return call ? "fn" : "prop";
      }
      if (ATOMS.has(name)) return "atom";
      if (KEYWORDS.has(name)) {
        // `type` and `export` are only keywords at the start of a statement.
        if ((name === "type" || name === "export") && !/^\s+[A-Za-z_]/.test(stream.string.slice(stream.pos))) {
          return "variableName";
        }
        if (name === "function" || name === "do" || name === "then" || name === "repeat") state.depth++;
        else if (name === "end" || name === "until") state.depth = Math.max(0, state.depth - 1);
        return "keyword";
      }
      if (BUILTINS.has(name)) return "builtin";
      return call ? "fn" : "variableName";
    }

    const op = stream.match(/^(\.\.\.|\.\.=?|::|->|\/\/=?|[+\-*/%^]=?|==|~=|<=|>=|[=<>#&|?~])/) as RegExpMatchArray | null;
    if (op) {
      state.prev = op[0];
      return "operator";
    }

    stream.next();
    state.prev = ch;
    if (ch === "{" || ch === "(") state.depth++;
    else if (ch === "}" || ch === ")") state.depth = Math.max(0, state.depth - 1);
    return /[()[\]{}]/.test(ch) ? "bracket" : "punctuation";
  },

  indent(state, textAfter, context) {
    const closing = /^\s*(end|until|else|elseif|[)}])/.test(textAfter);
    return Math.max(0, state.depth - (closing ? 1 : 0)) * context.unit;
  },

  languageData: {
    commentTokens: { line: "--", block: { open: "--[[", close: "]]" } },
    closeBrackets: { brackets: ["(", "[", "{", '"', "'", "`"] },
    indentOnInput: /^\s*(end|until|else|elseif|[)}])$/,
  },

  tokenTable: {
    fn: t.function(t.variableName),
    builtin: t.standard(t.variableName),
    type: t.typeName,
    prop: t.propertyName,
  },
};

export const luau = StreamLanguage.define(parser);

// ------------------------------------------------------------ completion

const list = (names: string, type: string, detail?: string): Completion[] =>
  names.split(" ").map((label) => ({ label, type, detail }));

const SERVICES = list(
  "Players Workspace ReplicatedStorage ReplicatedFirst RunService UserInputService TweenService HttpService Lighting StarterGui StarterPlayer StarterPack CoreGui Teams SoundService Debris TeleportService MarketplaceService CollectionService ContextActionService GuiService PathfindingService TextChatService VirtualUser VirtualInputManager Stats LogService",
  "class",
  "service",
);

const CLASSES = list(
  "Part MeshPart Model Folder ScreenGui BillboardGui SurfaceGui Frame ScrollingFrame TextLabel TextButton TextBox ImageLabel ImageButton UICorner UIStroke UIGradient UIListLayout UIGridLayout UIPadding UIScale UIAspectRatioConstraint Highlight Sound Animation BindableEvent BindableFunction RemoteEvent RemoteFunction BodyVelocity BodyGyro LinearVelocity AlignPosition AlignOrientation Attachment Beam Trail ParticleEmitter PointLight SpotLight SelectionBox Tool Humanoid StringValue NumberValue BoolValue ObjectValue IntValue",
  "class",
);

const METHODS = list(
  "GetService FindFirstChild FindFirstChildOfClass FindFirstChildWhichIsA FindFirstAncestor WaitForChild GetChildren GetDescendants IsA IsDescendantOf Destroy Clone ClearAllChildren GetFullName GetAttribute SetAttribute GetAttributes GetPropertyChangedSignal Connect Once Wait Disconnect FireServer InvokeServer FireClient Fire Invoke GetPlayers GetPlayerFromCharacter GetMouse Kick LoadCharacter PivotTo GetPivot MoveTo SetPrimaryPartCFrame GetBoundingBox Create Play Pause Cancel Stop HttpGet JSONEncode JSONDecode IsLoaded Raycast BindToRenderStep UnbindFromRenderStep IsKeyDown GetMouseLocation ChangeState LoadAnimation EquipTool UnequipTools TakeDamage",
  "method",
);

const MEMBERS: Record<string, Completion[]> = {
  math: list("abs ceil floor round sqrt sin cos tan asin acos atan atan2 exp log log10 max min pow random randomseed clamp sign noise fmod modf rad deg lerp huge pi", "function"),
  string: list("format find gmatch gsub match sub len lower upper rep reverse byte char split pack unpack", "function"),
  table: list("insert remove concat sort find clear clone create freeze isfrozen unpack pack move maxn", "function"),
  task: list("wait spawn defer delay cancel synchronize desynchronize", "function"),
  coroutine: list("create resume yield wrap status running close isyieldable", "function"),
  os: list("time clock date difftime", "function"),
  debug: list("traceback info profilebegin profileend getinfo getupvalue setupvalue getconstants getprotos", "function"),
  bit32: list("band bor bxor bnot lshift rshift arshift extract replace btest countlz countrz", "function"),
  Instance: list("new fromExisting", "function"),
  Vector3: list("new zero one xAxis yAxis zAxis", "function"),
  Vector2: list("new zero one", "function"),
  CFrame: list("new lookAt Angles fromEulerAnglesXYZ fromOrientation fromAxisAngle identity", "function"),
  Color3: list("new fromRGB fromHSV fromHex", "function"),
  UDim2: list("new fromScale fromOffset", "function"),
  UDim: list("new", "function"),
  TweenInfo: list("new", "function"),
  Drawing: list("new Fonts", "function"),
  Enum: list("KeyCode UserInputType UserInputState Material HumanoidStateType EasingStyle EasingDirection Font PartType RaycastFilterType RenderPriority ZIndexBehavior", "enum"),
  game: list("Players Workspace Lighting ReplicatedStorage CoreGui PlaceId GameId JobId", "property"),
};

const GLOBAL_OPTIONS: Completion[] = [
  ...[...KEYWORDS, ...ATOMS].map((label) => ({ label, type: "keyword" })),
  ...LUA_GLOBALS.map((label) => ({ label, type: "function" })),
  ...ROBLOX_GLOBALS.map((label) => ({ label, type: "variable", detail: "Roblox" })),
  ...EXECUTOR_GLOBALS.map((label) => ({ label, type: "function", detail: "executor" })),
];

function luauSource(context: CompletionContext): CompletionResult | null {
  // Inside GetService("…") or Instance.new("…")
  const quoted = context.matchBefore(/(GetService|Instance\.new)\(\s*["'][\w]*/);
  if (quoted) {
    const from = quoted.from + quoted.text.search(/["']/) + 1;
    return { from, options: quoted.text.startsWith("GetService") ? SERVICES : CLASSES, validFor: /^\w*$/ };
  }

  const member = context.matchBefore(/[\w.]+\.\w*/);
  if (member) {
    const dot = member.text.lastIndexOf(".");
    const owner = member.text.slice(0, dot).split(".").pop()!;
    const options = MEMBERS[owner];
    if (options) return { from: member.from + dot + 1, options, validFor: /^\w*$/ };
    return null;
  }

  const method = context.matchBefore(/:\w*/);
  if (method && context.state.sliceDoc(method.from - 1, method.from) !== ":") {
    return { from: method.from + 1, options: METHODS, validFor: /^\w*$/ };
  }

  const word = context.matchBefore(/[A-Za-z_]\w*/);
  if (!word || (word.from === word.to && !context.explicit)) return null;
  return { from: word.from, options: [...SNIPPETS, ...GLOBAL_OPTIONS], validFor: /^\w*$/ };
}

/** Luau names where they apply; otherwise any word already in the document. */
export const luauCompletions = [
  (context: CompletionContext) => luauSource(context) ?? completeAnyWord(context),
];

// -------------------------------------------------------------- snippets

const snip = (label: string, detail: string, template: string) =>
  snippetCompletion(template, { label, detail, type: "snippet", boost: 10 });

export const SNIPPETS: Completion[] = [
  snip("func", "function", "local function ${name}(${args})\n\t${}\nend"),
  snip("fori", "numeric loop", "for ${i} = 1, ${count} do\n\t${}\nend"),
  snip("forp", "loop over a table", "for ${key}, ${value} in pairs(${tbl}) do\n\t${}\nend"),
  snip("fora", "loop over an array", "for ${i}, ${item} in ipairs(${list}) do\n\t${}\nend"),
  snip("loop", "repeat while a flag is set", "while ${enabled} do\n\t${}\n\ttask.wait(${0.1})\nend"),
  snip("pcall", "protected call", "local ok, err = pcall(function()\n\t${}\nend)\nif not ok then\n\twarn(err)\nend"),
  snip("service", "get a service", 'local ${Players} = game:GetService("${Players}")'),
  snip("connect", "connect to an event", "${signal}:Connect(function(${args})\n\t${}\nend)"),
  snip("waitchild", "wait for a child", '${parent}:WaitForChild("${name}")'),
  snip(
    "keybind",
    "run code on a key press",
    'game:GetService("UserInputService").InputBegan:Connect(function(input, typing)\n\tif typing then return end\n\tif input.KeyCode == Enum.KeyCode.${F} then\n\t\t${}\n\tend\nend)',
  ),
  snip(
    "esp",
    "highlight other players",
    'local Players = game:GetService("Players")\n\nfor _, other in ipairs(Players:GetPlayers()) do\n\tif other ~= Players.LocalPlayer and other.Character then\n\t\tlocal highlight = Instance.new("Highlight")\n\t\thighlight.FillTransparency = ${0.8}\n\t\thighlight.Parent = other.Character\n\tend\nend',
  ),
  snip(
    "tween",
    "animate a property",
    'game:GetService("TweenService"):Create(${instance}, TweenInfo.new(${0.3}), { ${Property} = ${value} }):Play()',
  ),
  snip("arg", "value asked for before running", "local ${name} = ${value} --@arg"),
];

// ------------------------------------------------------------ formatting

/** Removes strings and comments from one line; reports a long bracket left open. */
function strip(line: string): { code: string; open: string | null } {
  let code = "";
  let i = 0;
  while (i < line.length) {
    const rest = line.slice(i);
    const long = /^(--)?\[(=*)\[/.exec(rest);
    if (long) {
      const close = `]${long[2]}]`;
      const end = rest.indexOf(close, long[0].length);
      if (end < 0) return { code, open: close };
      i += end + close.length;
      continue;
    }
    if (rest.startsWith("--")) break;
    const ch = line[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      i++;
      while (i < line.length && line[i] !== ch) i += line[i] === "\\" ? 2 : 1;
      i++;
      code += '""';
      continue;
    }
    code += ch;
    i++;
  }
  return { code, open: null };
}

const OPENERS = new Set(["function", "do", "then", "repeat", "{", "("]);
const CLOSERS = new Set(["end", "until", "}", ")"]);

/**
 * Re-indents a Luau script and trims trailing spaces. Line count is preserved.
 *
 * Each line that opens blocks adds one level however many it opens, so
 * `signal:Connect(function()` indents its body once and `end)` closes it.
 * `levels` holds, per indent level, how many openers are still unclosed.
 */
export function formatLuau(source: string, unit = "    "): string {
  const levels: number[] = [];
  let long: string | null = null;

  return source
    .split("\n")
    .map((raw) => {
      // Lines inside a multi-line string or comment are left exactly as written.
      if (long) {
        if (raw.includes(long)) long = null;
        return raw;
      }
      const line = raw.trim();
      if (line === "") return "";

      const { code, open } = strip(line);
      long = open;

      const branch = /^\s*(else|elseif)\b/.test(code);

      // Closers at the very start of the line pull that line back out.
      let lead = 0;
      for (let rest = code; ; ) {
        const hit = /^\s*(end\b|until\b|[})])[,;]?/.exec(rest);
        if (!hit) break;
        lead++;
        rest = rest.slice(hit[0].length);
      }
      const probe = levels.slice();
      let closed = 0;
      for (let i = 0; i < lead && probe.length; i++) {
        if (--probe[probe.length - 1] === 0) {
          probe.pop();
          closed++;
        }
      }
      const indent = unit.repeat(Math.max(0, levels.length - closed - (branch ? 1 : 0)));

      let mine = -1; // index of the level this line opened, if any
      let skipThen = /^\s*elseif\b/.test(code); // its `then` continues the same block
      for (const token of code.match(/\b(function|do|then|repeat|end|until)\b|[{}()]/g) ?? []) {
        if (OPENERS.has(token)) {
          if (token === "then" && skipThen) {
            skipThen = false;
          } else if (mine >= 0 && mine === levels.length - 1) {
            levels[mine]++;
          } else {
            mine = levels.push(1) - 1;
          }
        } else if (CLOSERS.has(token) && levels.length) {
          if (--levels[levels.length - 1] === 0) {
            levels.pop();
            if (mine >= levels.length) mine = -1;
          }
        }
      }

      return indent + line;
    })
    .join("\n");
}
