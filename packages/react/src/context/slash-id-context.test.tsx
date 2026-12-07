import { render, waitFor, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SlashIDProviderImplementation } from "./slash-id-context";
import { MockSlashID, testToken } from "../components/test-utils";
import { User, type SlashIDOptions } from "@slashid/slashid";
import { useSlashID } from "../hooks/use-slash-id";

describe("Lifecycle methods", () => {
  it("calls onInitError if getUserFromURL throws", async () => {
    const error = new Error("getUserFromURL error");
    const createSlashID = (options: SlashIDOptions) => {
      const mockSid = new MockSlashID(options);
      mockSid.getUserFromURL = jest.fn().mockRejectedValue(error);
      return mockSid;
    };

    const onInitError = jest.fn();

    render(
      <SlashIDProviderImplementation
        createSlashID={createSlashID}
        onInitError={onInitError}
        oid="test-oid"
        analyticsEnabled={false}
        tokenStorage="memory"
      >
        Test
      </SlashIDProviderImplementation>
    );

    await waitFor(() => {
      expect(onInitError).toHaveBeenCalledWith(error);
    });
    expect(screen.getByText("Test")).toBeInTheDocument();
  });

  it("calls onInitError if createAnonymousUser throws", async () => {
    const error = new Error("createAnonymousUser error");
    const createSlashID = (options: SlashIDOptions) => {
      const mockSid = new MockSlashID(options);
      mockSid.getUserFromURL = jest.fn().mockResolvedValue(null);
      mockSid.createAnonymousUser = jest.fn().mockRejectedValue(error);
      return mockSid;
    };

    const onInitError = jest.fn();

    render(
      <SlashIDProviderImplementation
        createSlashID={createSlashID}
        onInitError={onInitError}
        oid="test-oid"
        analyticsEnabled={false}
        tokenStorage="memory"
        anonymousUsersEnabled
      >
        Test
      </SlashIDProviderImplementation>
    );

    await waitFor(() => {
      expect(onInitError).toHaveBeenCalledWith(error);
    });
    expect(screen.getByText("Test")).toBeInTheDocument();
  });
});

function ShowOid() {
  const { sdkState, __oid } = useSlashID();
  return <span data-testid="oid">{sdkState === "ready" ? __oid : ""}</span>;
}

describe("__oid", () => {
  it("is the org the provider was booted on", async () => {
    const createSlashID = (options: SlashIDOptions) => {
      const mockSid = new MockSlashID(options);
      mockSid.getUserFromURL = vi.fn().mockResolvedValue(null);
      return mockSid;
    };

    render(
      <SlashIDProviderImplementation
        createSlashID={createSlashID}
        oid="boot-oid"
        analyticsEnabled={false}
        tokenStorage="memory"
      >
        <ShowOid />
      </SlashIDProviderImplementation>
    );

    await waitFor(() => {
      expect(screen.getByTestId("oid")).toHaveTextContent("boot-oid");
    });
  });
});

function SwitchTo({ oid }: { oid: string }) {
  const { sdkState, __switchOrganizationInContext } = useSlashID();
  if (sdkState !== "ready") return null;
  return (
    <button onClick={() => __switchOrganizationInContext({ oid })}>
      switch
    </button>
  );
}

describe("__ssoRedirectTarget", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is sent with an org switch", async () => {
    const getTokenForOrganization = vi
      .spyOn(User.prototype, "getTokenForOrganization")
      .mockResolvedValue(testToken);
    const createSlashID = (options: SlashIDOptions) => {
      const mockSid = new MockSlashID(options);
      mockSid.getUserFromURL = vi.fn().mockResolvedValue(null);
      return mockSid;
    };

    render(
      <SlashIDProviderImplementation
        createSlashID={createSlashID}
        oid="boot-oid"
        initialToken={testToken}
        analyticsEnabled={false}
        tokenStorage="memory"
        __skipTokenValidation
        __ssoRedirectTarget="https://portal.test/login/redirect"
      >
        <SwitchTo oid="manager-oid" />
      </SlashIDProviderImplementation>
    );

    await userEvent.click(await screen.findByRole("button"));

    await waitFor(() => {
      expect(getTokenForOrganization).toHaveBeenCalledWith("manager-oid", {
        redirectTarget: "https://portal.test/login/redirect",
      });
    });
  });
});
