import VirtualMachine from './virtual-machine.js';
import ArgumentType from './extension-support/argument-type.js';
import BlockType from './extension-support/block-type.js';

// @why 枚举挂到构造器上：编辑器/扩展作者只需要依赖包入口，不必知道内部文件路径。
// virtual-machine 尚未迁移到 TS，这里用交叉类型补上静态成员声明。
const VirtualMachineWithEnums = VirtualMachine as typeof VirtualMachine & {
    ArgumentType: typeof ArgumentType;
    BlockType: typeof BlockType;
};
VirtualMachineWithEnums.ArgumentType = ArgumentType;
VirtualMachineWithEnums.BlockType = BlockType;

export default VirtualMachine;
export type {default as VirtualMachine} from './virtual-machine.js';
export {ArgumentType, BlockType};
