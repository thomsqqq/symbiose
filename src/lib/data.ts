// Seed data shown until the executor backend is wired in.

export type Level = "info" | "print" | "warn" | "error";

export interface ScriptFile {
  id: string;
  name: string;
  folder: string;
  content: string;
  saved: string;
  modified: string;
  /** Runs by itself on every client that attaches */
  autoexec?: boolean;
  /** Earlier saves, newest first */
  versions?: { at: number; content: string }[];
}

export interface Folder {
  id: string;
  name: string;
}

export interface Client {
  pid: number;
  /** Roblox user id, used to resolve the avatar headshot */
  userId: number;
  displayName: string;
  username: string;
  /** Experience the client is in, and its Roblox place id */
  game: string;
  placeId: number;
  attached: boolean;
  selected: boolean;
}

export interface LogLine {
  id: number;
  time: string;
  level: Level;
  text: string;
  /** Client the line came from, when known */
  pid?: number;
  /** Script and line an error points at, parsed from the message */
  source?: { file: string; line: number };
}

export const folders: Folder[] = [
  { id: "workspace", name: "Workspace" },
  { id: "universal", name: "Universal" },
  { id: "autoexec", name: "Autoexec" },
];

const panel = `-- a draggable panel, parented to the hidden UI root
local gui = Instance.new("ScreenGui")
gui.Name = "SymbiosePanel"
gui.ResetOnSpawn = false
gui.Parent = gethui()

local frame = Instance.new("Frame")
frame.Size = UDim2.fromOffset(280, 160)
frame.Position = UDim2.new(0.5, -140, 0.5, -80)
frame.BackgroundColor3 = Color3.fromRGB(17, 17, 19)
frame.Active = true
frame.Parent = gui

local corner = Instance.new("UICorner")
corner.CornerRadius = UDim.new(0, 12)
corner.Parent = frame

local dragging, origin, start = false, nil, nil

frame.InputBegan:Connect(function(input)
    if input.UserInputType == Enum.UserInputType.MouseButton1 then
        dragging, origin, start = true, input.Position, frame.Position
    end
end)

frame.InputEnded:Connect(function(input)
    if input.UserInputType == Enum.UserInputType.MouseButton1 then
        dragging = false
    end
end)

game:GetService("UserInputService").InputChanged:Connect(function(input)
    if dragging and input.UserInputType == Enum.UserInputType.MouseMovement then
        local delta = input.Position - origin
        frame.Position = UDim2.new(
            start.X.Scale, start.X.Offset + delta.X,
            start.Y.Scale, start.Y.Offset + delta.Y
        )
    end
end)

print("panel mounted:", gui.Name, frame.AbsoluteSize)
`;

const fly = `local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInput = game:GetService("UserInputService")

local player = Players.LocalPlayer
local speed = 60 --@arg
local flying = false

local function root()
    local character = player.Character or player.CharacterAdded:Wait()
    return character:WaitForChild("HumanoidRootPart")
end

UserInput.InputBegan:Connect(function(input, typing)
    if typing then return end
    if input.KeyCode == Enum.KeyCode.F then
        flying = not flying
        print("fly", flying and "on" or "off")
    end
end)

RunService.Heartbeat:Connect(function(dt)
    if not flying then return end
    local camera = workspace.CurrentCamera
    local part = root()
    part.AssemblyLinearVelocity = Vector3.zero
    part.CFrame = part.CFrame + camera.CFrame.LookVector * speed * dt
end)
`;

const dump = `-- writes every instance path under workspace to a file
local lines = {}

local function walk(instance, depth)
    lines[#lines + 1] = string.rep("  ", depth) .. instance.ClassName .. " " .. instance.Name
    for _, child in ipairs(instance:GetChildren()) do
        walk(child, depth + 1)
    end
end

walk(workspace, 0)
writefile("symbiose/workspace.txt", table.concat(lines, "\\n"))
print("wrote", #lines, "instances to symbiose/workspace.txt")
`;

const speed = `local player = game:GetService("Players").LocalPlayer
local humanoid = (player.Character or player.CharacterAdded:Wait()):WaitForChild("Humanoid")

local speed = 48 --@arg

humanoid.WalkSpeed = speed
print("walk speed set to", humanoid.WalkSpeed)
`;

const remoteSpy = `-- logs every RemoteEvent fired from this client
local old
old = hookmetamethod(game, "__namecall", function(self, ...)
    local method = getnamecallmethod()
    if method == "FireServer" and self:IsA("RemoteEvent") then
        print("remote", self:GetFullName(), ...)
    end
    return old(self, ...)
end)
`;

const esp = `local Players = game:GetService("Players")

local function mark(character)
    local highlight = Instance.new("Highlight")
    highlight.FillTransparency = 0.8
    highlight.OutlineColor = Color3.fromRGB(237, 237, 239)
    highlight.Parent = character
end

for _, other in ipairs(Players:GetPlayers()) do
    if other ~= Players.LocalPlayer and other.Character then
        mark(other.Character)
    end
end
`;

const keybinds = `-- runs on attach
getgenv().SymbioseKeys = {
    toggle = Enum.KeyCode.RightShift,
    panic = Enum.KeyCode.End,
}

print("autoexec: keybinds loaded")
`;

function file(id: string, name: string, folder: string, content: string, modified: string): ScriptFile {
  return { id, name, folder, content, saved: content, modified };
}

export const files: ScriptFile[] = [
  file("panel", "panel.luau", "workspace", panel, "Today, 12:38"),
  file("fly", "fly.luau", "workspace", fly, "Today, 11:02"),
  file("dump", "dump.luau", "workspace", dump, "Yesterday"),
  file("speed", "speed.luau", "workspace", speed, "3 Dec"),
  file("remote-spy", "remote-spy.luau", "universal", remoteSpy, "1 Dec"),
  file("esp", "esp.luau", "universal", esp, "28 Nov"),
  { ...file("keybinds", "keybinds.luau", "autoexec", keybinds, "21 Nov"), autoexec: true },
];

// Demo clients use public Roblox staff accounts so real headshots resolve.
export const clients: Client[] = [
  { pid: 18324, userId: 156, displayName: "builderman", username: "builderman", game: "Natural Disaster Survival", placeId: 189707, attached: true, selected: true },
  { pid: 20117, userId: 1, displayName: "Roblox", username: "Roblox", game: "Fisch", placeId: 16732694052, attached: true, selected: true },
  { pid: 21450, userId: 2, displayName: "John Doe", username: "johndoe", game: "Baseplate", placeId: 4483381587, attached: false, selected: false },
];

export const logs: LogLine[] = [
  { id: 1, time: "12:41:02", level: "info", text: "Attached to Sober (PID 18324)", pid: 18324 },
  { id: 2, time: "12:41:03", level: "print", text: "autoexec: keybinds loaded", pid: 18324 },
  { id: 3, time: "12:41:05", level: "print", text: "panel mounted: SymbiosePanel 280, 160", pid: 18324 },
  { id: 4, time: "12:41:07", level: "info", text: "Attached to Sober (PID 20117)", pid: 20117 },
  { id: 5, time: "12:41:09", level: "warn", text: "fly:11: Infinite yield possible on 'Character:WaitForChild(\"HumanoidRootPart\")'", pid: 20117, source: { file: "fly", line: 11 } },
  { id: 6, time: "12:41:12", level: "error", text: "speed:2: attempt to index nil with 'WaitForChild'", pid: 18324, source: { file: "speed", line: 2 } },
];
