# 成理一号 SAR 本地联调

目标库为 MySQL 8 的 chengli-data。表 chengli_sar_scene 存产品编号、日期、经纬度外框、预览及原件的相对路径、字节数和免费下载状态。文件仍放在Discovery-SearchUI 上一级的影像目录。移动数据时，用 CHENGLI_DATA_ROOT 指向包含这些目录的新根路径。

1. 在 DataGrip 的 chengli-data 连接执行 `behind/sql/import-seven-scenes.sql`（仅首次导入原始七景时使用）。按场景编号更新，可重复执行，已有免费下载状态会保留。也可安装 tifffile 后运行 `python behind/catalog.py import`，从 TIFF 重新提取外框和路径。
2. 默认使用 MySQL 登录配置 `chengli`，可通过 `CHENGLI_MYSQL_LOGIN_PATH` 指定其他配置。已有可用配置时跳过此步。首次配置用 MySQL 自带的 mysql_config_editor 配置登录。PowerShell 中运行这两条命令，第一条会在终端提示输入密码。若 MySQL 客户端不在 PATH 中，可用完整路径，或将 MYSQL 环境变量设为 mysql.exe 的完整路径。

   mysql_config_editor set --login-path=chengli --host=localhost --user=你的MySQL用户名 --password
   $env:CHENGLI_MYSQL_LOGIN_PATH = 'chengli'

   如果使用 CMD（提示符没有 PS），用以下命令设置同一变量：

   set "CHENGLI_MYSQL_LOGIN_PATH=chengli"

3. 在 PyCharm 直接运行 `catalog.py`，默认启动后端，无需填写脚本参数。也可从 Discovery-SearchUI 目录执行 `python behind/catalog.py serve`。两种方式任选其一。保持后端运行，在 Discovery-SearchUI 目录另开终端执行 `npm start`，打开 http://localhost:4200 查询影像。
4. 导入的影像默认不开放下载。甲方确认可免费下载后，可在 DataGrip 用 UPDATE chengli_sar_scene SET free_download = TRUE WHERE id = '经确认的产品编号'; 开放对应景。刷新或重新查询后，结果列表显示该景的下载按钮。正式部署前应在反向代理中将 /api/chengli/ 转发到本地服务，并接入正式的账户与审批服务。

已支持日期和空间范围检索、覆盖外框、缩略图以及原始 TIFF 下载。日期取自产品文件名，需用数据方资料核对；覆盖范围为栅格外框。Galongla 的辅助 XML 是统计信息，TIFF 自带地理坐标。查询接口支持 output=DATES，返回区域内有影像的日期。现有日期控件尚未绑定这个接口。

## 下载申请和管理员上传

普通账号使用后端会话。现有普通账号默认仍为 admin；之前只在浏览器中修改的密码不再用于登录。服务器可通过 CHENGLI_USER_ACCOUNTS 设置普通账号，值为用户名到密码的 JSON 对象。supadmin 仍由 CHENGLI_ADMIN_PASSWORD 单独配置。上述配置仅适合当前本地联调，正式部署应接入统一的服务端账号系统。

用户在受限影像卡片、详情或购物车提交申请，可在「我的申请」查看结果及下载已获批产品。管理员在「下载审批」处理申请。授权绑定后端识别的账号和影像编号，不修改 MySQL 中的全局开放状态。申请记录、附件、公告和影像筛选元数据保存在数据根目录的 `chengli-announcements.sqlite3` 中（可通过 `CHENGLI_ANNOUNCEMENT_DB` 指定文件），备份时请一并保留。

管理员上传需要先由数据库管理员执行 `behind/sql/enable-admin-upload.sql`，为 chengli_app 增加目标影像目录表的 INSERT 权限。上传接收北向、无旋转、像元区域 GeoTIFF（EPSG:3857 或 EPSG:4326，最大 512 MB，预览解码最多 1 亿样本）。原件及预览位于数据根目录的 uploaded-sar，影像目录写入现有 MySQL；重复影像编号不会覆盖原件。运行上传功能所需的 Python 包为 tifffile、numpy 和 Pillow；某些 TIFF 压缩格式还需 imagecodecs。
