/**
 * 学术主页默认资料（公开仓库里的初始值）
 *
 * 目前是空白草稿：没有预置任何姓名、单位、论文或履历。
 * 在页面上点「✎ 编辑主页资料」填写后只保存在本机浏览器；
 * 想让所有访客都看到，点「⬇ 导出配置」得到 profile-data.js，覆盖本文件后提交到仓库。
 */
(function () {
  window.ACADEMIC_PROFILE_DEFAULT = {
    nameZh: '（姓名待填写）',
    nameEn: 'DRAFT — NOT PUBLISHED',
    role: '',
    affiliation: '',
    location: '',
    email: '',
    github: '',
    scholar: '',
    orcid: '',
    bio: '这是一个还没填写的学术主页模板。点右上角「✎ 编辑主页资料」填入姓名、单位和研究简介；「＋ 新增代表作」添加论文。',
    news: [],
    pillars: [],
    publications: [],
    timeline: []
  };
})();
