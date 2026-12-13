/** Data posted to this ioDevice. */
interface UserDataPayload {
    username: string;
}

class UserData {
    _username: string;

    constructor () {
        this._username = '';
    }

    /**
     * Handler for updating the username
     * @param data Data posted to this ioDevice.
     */
    postData (data: UserDataPayload): void {
        this._username = data.username;
    }

    /**
     * Getter for username. Initially empty string, until set via postData.
     * @returns The current username
     */
    getUsername (): string {
        return this._username;
    }
}

export default UserData;
