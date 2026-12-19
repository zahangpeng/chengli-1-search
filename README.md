# 成理一号卫星数据平台

## 本机启动

确认 MySQL 服务已运行，在 `Discovery-SearchUI` 目录打开两个终端，分别执行以下命令，运行期间保持两个终端开启。

1. 在 PyCharm 直接运行 `behind/catalog.py`，脚本参数留空即可。也可以在终端执行 `npm run backend`。两种方式任选其一，看到 `Chengli SAR API listening on 127.0.0.1:8765` 表示后端已启动。
2. 前端执行 `npm run dev` 或 `npm start`，编译完成后打开 [平台首页](http://localhost:4200/)。

已有依赖和数据库的本机可以直接启动。首次安装前端依赖时，在项目根目录执行 `npm --prefix front ci`。构建前端执行 `npm run build`，输出位于 `front/dist/search-ui/browser`。

## 目录说明

| 位置 | 内容 |
| --- | --- |
| [front/src](front/src) | Angular 页面、组件、地图、样式和静态资源 |
| [front](front) | 前端依赖清单、构建配置、接口代理、测试和工具脚本 |
| [behind/catalog.py](behind/catalog.py) | Python 服务入口、影像检索、账号、申请审批、下载和数据库访问 |
| [behind/sql](behind/sql) | MySQL 影像导入与授权脚本，已有数据库无需重复执行 |
| [behind/analytics](behind/analytics) | 独立的数据分析脚本 |

## 数据位置与排查

MySQL 库 `chengli-data` 的 `chengli_sar_scene` 表保存影像目录。后端默认使用本机名为 `chengli` 的 MySQL 登录配置。影像文件和 `chengli-announcements.sqlite3` 默认保留在 `Discovery-SearchUI` 的上一级目录。迁移或备份时需要分别保存 MySQL 数据、SQLite 文件和影像目录。配置方法见[后端说明](behind/README.md)。

前端通过 [proxy.chengli.json](front/proxy.chengli.json) 将 `/api/chengli/` 请求转发到后端。若出现 `ECONNREFUSED 127.0.0.1:8765`，先检查后端终端，再打开[影像数量接口](http://127.0.0.1:8765/api/chengli/scenes?output=COUNT)验证连接。
