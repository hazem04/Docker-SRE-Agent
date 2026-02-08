import Docker from "dockerode";
import dotenv from "dotenv";

dotenv.config();

const socketPath = process.env.DOCKER_SOCKET_PATH || "//./pipe/docker_engine";

const docker = new Docker({ socketPath });

export default docker;
