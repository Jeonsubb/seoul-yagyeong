// Metro 설정. 웹 앱(../src)의 순수 코드를 복사하지 않고 그 자리에서 불러온다.
// - watchFolders: 저장소 전체가 아니라 공유하는 폴더만 지켜본다(웹의 node_modules·.next는 보지 않는다).
// - nodeModulesPaths: 공유 파일이 패키지를 찾을 때도 mobile/node_modules만 쓴다(React가 둘이 되지 않게).
// 경로 별칭(@/*, @shared/*, @pamini/*)은 tsconfig.json의 paths를 Expo가 그대로 읽는다.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const repoRoot = path.resolve(projectRoot, '..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [path.join(repoRoot, 'src/lib'), path.join(repoRoot, 'src/components/pamini')];
config.resolver.nodeModulesPaths = [path.join(projectRoot, 'node_modules')];

module.exports = config;
