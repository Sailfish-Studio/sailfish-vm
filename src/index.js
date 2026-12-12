import VirtualMachine from './virtual-machine';
import ArgumentType from './extension-support/argument-type';
import BlockType from './extension-support/block-type';

// @why 枚举挂到构造器上：编辑器/扩展作者只需要依赖包入口，不必知道内部文件路径。
VirtualMachine.ArgumentType = ArgumentType;
VirtualMachine.BlockType = BlockType;

export default VirtualMachine;
export {ArgumentType, BlockType};
