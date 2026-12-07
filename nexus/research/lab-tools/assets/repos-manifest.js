/**
 * Multi-Repo Lab Studio — Mounted Codebases Manifest
 * Add future local repositories here (or via the visual "+ 注册新代码库" button in the UI).
 */
(function () {
  window.LAB_REPOS_MANIFEST = [
    {
      id: 'repo-fp-gaussian',
      slug: 'fp-resonator-optics',
      name: 'F-P 光学腔几何稳定图与高斯模式匹配库',
      category: '光学腔设计',
      lang: 'JS Physics Core',
      status: 'ready',
      version: 'v1.4',
      builtinType: 'fp-designer',
      desc: '输入腔长 L、两镜曲率半径 R₁/R₂、波长与镜面反射率，计算稳定参数 g₁g₂、FSR、精细度、线宽 κ、基模束腰 w₀ 与模体积。近轴高斯模近似；两镜反射率相同、不计损耗。'
    },
    {
      id: 'repo-vrs-analyzer',
      slug: 'cqed-rabi-coupling',
      name: '腔-原子强耦合协同参数与真空拉比谱仪',
      category: '腔 QED 动力学',
      lang: 'JS Coupled-Mode',
      status: 'ready',
      version: 'v2.0',
      builtinType: 'vrs-analyzer',
      desc: '给定 g、κ、γ（均为 /2π，κ 和 γ 取全宽）和原子数 N，计算 C₁ = 4g²/(κγ)、C_N = N·C₁，并画弱驱动、原子与腔共振时的透射谱 T(Δ)；可导出 CSV。'
    },
    {
      id: 'repo-spectrum-fitter',
      slug: 'cavity-trace-fitter',
      name: '实验透射光谱上传与洛伦兹/双峰自动拟合库',
      category: '实验数据处理',
      lang: 'Data Fitting',
      status: 'ready',
      version: 'v1.2',
      builtinType: 'trace-fitter',
      desc: '上传两列（失谐 MHz，信号）的 .csv / .txt，或生成带噪声的模拟数据，用粗网格搜索估计 κ 和 g。假设共振在 Δ=0、无基线偏置、γ/2π 固定 6 MHz——只用于快速查看，不是正式拟合。'
    },
    {
      id: 'repo-python-sandbox',
      slug: 'local-codebase-runner',
      name: '本地上传代码库挂载 & Python/Web 直跑沙盒',
      category: '多代码库容器',
      lang: 'Python WASM / HTML',
      status: 'wasm',
      version: 'Pyodide 0.26',
      builtinType: 'local-runner',
      desc: '选择本地文件夹或脚本（.py / .html / .js / .csv），在浏览器里用 Pyodide 运行 NumPy / SciPy / Matplotlib 并出图。文件只读进本页内存，不会上传到任何服务器。',
      samplePython: `import numpy as np
import matplotlib.pyplot as plt

# ==========================================================
# 示例本地 Python 代码库：耗散 Jaynes-Cummings 真空拉比振荡与透射谱
# 你可以直接修改下方参数，或点击上方「📂 上传本地代码库文件夹」运行你自己的脚本！
# ==========================================================
g = 15.0       # 单光子耦合强度 g/2pi (MHz)
kappa = 2.4    # 腔场衰减率 kappa/2pi (MHz)
gamma = 6.06   # 原子自发辐射率 gamma/2pi (MHz, 87Rb D2)

C1 = 4 * g**2 / (kappa * gamma)
print(f"[Cavity QED Report] g/2pi = {g} MHz, kappa/2pi = {kappa} MHz, gamma/2pi = {gamma} MHz")
print(f"-> Single-atom cooperativity C1 = {C1:.2f}")
print(f"-> Photon collection efficiency eta = {C1/(1+C1)*100:.1f}%")

# 1. 复有效非厄米缀饰态动力学 |c_e(t)|^2, |c_1(t)|^2
t = np.linspace(0, 0.25, 500)  # 微秒 (us)
Omega = np.sqrt((2*np.pi*g)**2 - (2*np.pi*(kappa - gamma)/4)**2 + 0j)
decay = np.exp(-2*np.pi*(kappa + gamma)*t / 4)
P_atom = np.abs(decay * np.cos(Omega * t))**2
P_photon = np.abs(decay * np.sin(Omega * t))**2

# 2. 弱驱动腔归一化透射谱 T(Delta)
delta = np.linspace(-45, 45, 600)
T_coupled = np.abs((kappa/2) / (-1j*delta + kappa/2 + g**2 / (-1j*delta + gamma/2)))**2
T_bare = (kappa/2)**2 / (delta**2 + (kappa/2)**2)

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10.5, 4.0), dpi=130)
fig.patch.set_facecolor('#0b1222')
for ax in (ax1, ax2):
    ax.set_facecolor('#101a30')
    ax.tick_params(colors='#94a3b8')
    for s in ax.spines.values():
        s.set_color('#334155')

ax1.plot(t * 1000, P_atom, color='#22d3ee', lw=2.0, label='Atom |e,0>')
ax1.plot(t * 1000, P_photon, color='#fbbf24', lw=2.0, ls='--', label='Cavity |g,1>')
ax1.set_title(f'Vacuum Rabi Oscillations (C1 = {C1:.1f})', color='#f1f5f9', fontsize=11)
ax1.set_xlabel('Time t (ns)', color='#cbd5e1')
ax1.set_ylabel('Population', color='#cbd5e1')
ax1.legend(facecolor='#0f172a', edgecolor='#334155', labelcolor='#e2e8f0')

ax2.plot(delta, T_bare, color='#64748b', lw=1.3, ls=':', label='Bare Cavity')
ax2.plot(delta, T_coupled, color='#38bdf8', lw=2.2, label='Coupled Normal Modes')
ax2.fill_between(delta, 0, T_coupled, color='#38bdf8', alpha=0.18)
ax2.set_title('Cavity Transmission Spectrum T(Δ)', color='#f1f5f9', fontsize=11)
ax2.set_xlabel('Detuning Δ/2π (MHz)', color='#cbd5e1')
ax2.set_ylabel('Normalized Transmission', color='#cbd5e1')
ax2.legend(facecolor='#0f172a', edgecolor='#334155', labelcolor='#e2e8f0')

plt.tight_layout()
plt.show()
`
    },
    {
      id: 'repo-slot-rydberg',
      slug: 'your-next-local-repo',
      name: '[示例插槽] 自定义网页工具',
      category: '待挂载本地库',
      lang: 'Custom Repo Slot',
      status: 'template',
      version: 'Slot #1',
      builtinType: 'external-slot',
      entryUrl: './repos/sample-custom-tool/index.html',
      githubUrl: 'https://github.com/',
      desc: '示例：把一个独立网页工具放进 lab-tools/repos/<目录名>/ 后，可在这里内嵌打开。用不到可以点「删除插槽」。'
    }
  ];
})();
