# 操作记录

1. 点击 iCloud 主页上的 Hide My Email 贴片。
   - 可访问树层级：RootWebArea "iCloud" > main > heading "Hide My Email" (level=2)。
   - 贴片内容参考：紧邻的说明文本为 "Keep your email private"（StaticText），同一贴片内还有 "Addresses"、"28 Active"、"4 Inactive" 等统计文本。
   - 触发方式：点击该贴片区域中的 "Hide My Email" 标题（heading）。
2. 点击 Hide My Email 弹窗内的“Add”加号按钮。
   - 可访问树层级：RootWebArea "iCloud" > Iframe > RootWebArea "Hide My Email" > dialog "Hide My Email" > button "Add"。
   - 匹配规则：限定在 dialog 标题为 "Hide My Email" 的范围内，查找角色=button 且可访问名称="Add" 的元素并点击。
3. 检测是否生成邮箱地址；未生成则等待。
   - 可访问树层级：RootWebArea "iCloud" > Iframe > RootWebArea "Hide My Email" > dialog "Hide My Email" > heading "Create New Address" > StaticText "<random>@icloud.com"。
   - 匹配规则：在 dialog 标题为 "Hide My Email" 且存在 heading "Create New Address" 的范围内，查找包含 "@icloud.com" 的 StaticText；若不存在则持续轮询/等待直至出现。
4. 点击“Label your email address (for example, Shopping)”输入框并输入标签。
   - 可访问树层级：RootWebArea "iCloud" > Iframe > RootWebArea "Hide My Email" > dialog "Hide My Email" > textbox "Label your email address (for example, Shopping)"。
   - 匹配规则：使用可访问名称定位 textbox（不要依赖随机生成的 input id）；点击后填入 `weex-20`。
5. 点击“Create email address”按钮提交。
   - 可访问树层级：RootWebArea "iCloud" > Iframe > RootWebArea "Hide My Email" > dialog "Hide My Email" > button "Create email address"。
   - 匹配规则：等待按钮从 disabled 变为可用后点击（通常在标签输入完成后启用）。
6. 记录生成后的邮箱地址内容（不点击 Copy 按钮）。
   - 可访问树层级：RootWebArea "iCloud" > Iframe > RootWebArea "Hide My Email" > dialog "Hide My Email" > heading "Details:" > StaticText "Hide My Email:" > StaticText "<generated>@icloud.com"。
   - 记录值：`divorce.macaque.0l@icloud.com`。
   - 注意：不要触发 button "Copy email address"，仅仅读取显示文本。
7. 确认存在“Copy email address”按钮但不点击。
   - 可访问树层级：RootWebArea "iCloud" > Iframe > RootWebArea "Hide My Email" > dialog "Hide My Email" > button "Copy email address"。
   - 匹配规则：仅用于定位确认，跳过点击以便后续由 Tampermonkey 负责存储。
8. 点击关闭按钮退出弹窗。
   - 可访问树层级：RootWebArea "iCloud" > Iframe > RootWebArea "Hide My Email" > dialog "Hide My Email" > button "Close"。
   - 匹配规则：定位 aria-label="Close" 的按钮并点击。
