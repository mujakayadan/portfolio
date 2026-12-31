"""Deploy the public call service from the portfolio checkout."""

import json
import os
from pathlib import Path
import boto3

ROOT = Path(__file__).parent
STACK = "portfolio-voice"
REGION = "us-east-1"
KEY = "/portfolio/call/scribe"
VOICE_KEY = "/portfolio/call/voice"
PROFILE_KEY = "/portfolio/call/yarba"


def package():
    extras = json.loads(Path("src/data/profileExtras.json").read_text(encoding="utf8"))
    answers = json.loads((ROOT / "answers.json").read_text(encoding="utf8"))
    for key, text in answers.items():
        path = Path("public/persona/replies") / key
        assert path.with_suffix(".mp3").is_file()
        assert (
            json.loads(path.with_suffix(".json").read_text(encoding="utf8"))["text"]
            == text
        )
    return (
        (ROOT / "handler.py")
        .read_text(encoding="utf8")
        .replace("ANSWERS = {}  # packaged", "ANSWERS = " + repr(answers))
        .replace("EXTRAS = []  # packaged", "EXTRAS = " + repr(extras))
    )


def resource(kind, **props):
    return {"Type": "AWS::" + kind, "Properties": props}


def template(source):
    api = {"Ref": "Api"}
    function = {"Fn::GetAtt": ["Turn", "Arn"]}
    actions = [
        {
            "Effect": "Allow",
            "Action": ["dynamodb:UpdateItem"],
            "Resource": {"Fn::GetAtt": ["Quota", "Arn"]},
        },
        {
            "Effect": "Allow",
            "Action": ["ssm:GetParameter"],
            "Resource": [
                {
                    "Fn::Sub": "arn:aws:ssm:${AWS::Region}:${AWS::AccountId}:parameter"
                    + key
                }
                for key in (KEY, PROFILE_KEY)
            ],
        },
        {
            "Effect": "Allow",
            "Action": ["bedrock:InvokeModel"],
            "Resource": [
                {
                    "Fn::Sub": "arn:aws:bedrock:us-east-1:${AWS::AccountId}:inference-profile/us.amazon.nova-micro-v1:0"
                },
                "arn:aws:bedrock:us-*::foundation-model/amazon.nova-micro-v1:0",
            ],
        },
        {
            "Effect": "Allow",
            "Action": ["logs:CreateLogStream", "logs:PutLogEvents"],
            "Resource": {"Fn::GetAtt": ["Logs", "Arn"]},
        },
    ]
    resources = {
        "Quota": resource(
            "DynamoDB::Table",
            BillingMode="PAY_PER_REQUEST",
            AttributeDefinitions=[{"AttributeName": "id", "AttributeType": "S"}],
            KeySchema=[{"AttributeName": "id", "KeyType": "HASH"}],
            TimeToLiveSpecification={"AttributeName": "expiresAt", "Enabled": True},
        ),
        "Logs": resource(
            "Logs::LogGroup",
            LogGroupName="/aws/lambda/portfolio-voice-turn",
            RetentionInDays=7,
        ),
        "Role": resource(
            "IAM::Role",
            AssumeRolePolicyDocument={
                "Version": "2012-10-17",
                "Statement": [
                    {
                        "Effect": "Allow",
                        "Principal": {"Service": "lambda.amazonaws.com"},
                        "Action": "sts:AssumeRole",
                    }
                ],
            },
            Policies=[
                {
                    "PolicyName": "CallOnly",
                    "PolicyDocument": {"Version": "2012-10-17", "Statement": actions},
                }
            ],
        ),
        "Turn": resource(
            "Lambda::Function",
            FunctionName="portfolio-voice-turn",
            Runtime="python3.13",
            Code={"ZipFile": source},
            Handler="index.handler",
            MemorySize=512,
            Timeout=16,
            Role={"Fn::GetAtt": ["Role", "Arn"]},
            Environment={"Variables": {"TABLE": {"Ref": "Quota"}}},
        ),
        "Api": resource(
            "ApiGatewayV2::Api",
            Name=STACK,
            ProtocolType="HTTP",
            CorsConfiguration={
                "AllowOrigins": [
                    "https://mujakayadan.com",
                    "https://www.mujakayadan.com",
                ],
                "AllowMethods": ["POST"],
                "AllowHeaders": ["Content-Type", "X-Call-Session", "X-Call-Topic"],
                "MaxAge": 600,
            },
        ),
        "Integration": resource(
            "ApiGatewayV2::Integration",
            ApiId=api,
            IntegrationType="AWS_PROXY",
            IntegrationUri=function,
            PayloadFormatVersion="2.0",
            TimeoutInMillis=17500,
        ),
        "Route": resource(
            "ApiGatewayV2::Route",
            ApiId=api,
            RouteKey="POST /turn",
            Target={"Fn::Join": ["", ["integrations/", {"Ref": "Integration"}]]},
        ),
        "Stage": resource(
            "ApiGatewayV2::Stage",
            ApiId=api,
            StageName="$default",
            AutoDeploy=True,
            DefaultRouteSettings={"ThrottlingBurstLimit": 4, "ThrottlingRateLimit": 1},
        ),
        "Invoke": resource(
            "Lambda::Permission",
            Action="lambda:InvokeFunction",
            FunctionName=function,
            Principal="apigateway.amazonaws.com",
            SourceArn={
                "Fn::Sub": "arn:aws:execute-api:${AWS::Region}:${AWS::AccountId}:${Api}/*/POST/turn"
            },
        ),
    }
    resources["Quota"]["DeletionPolicy"] = "Retain"
    origins = resources["Api"]["Properties"]["CorsConfiguration"]["AllowOrigins"]
    live = {"Fn::GetAtt": ["Live", "Arn"]}
    live_actions = [
        {"Effect": "Allow", "Action": "lambda:InvokeFunction", "Resource": function},
        {
            "Effect": "Allow",
            "Action": "ssm:GetParameters",
            "Resource": [
                {
                    "Fn::Sub": "arn:aws:ssm:${AWS::Region}:${AWS::AccountId}:parameter"
                    + key
                }
                for key in (KEY, VOICE_KEY)
            ],
        },
        {
            "Effect": "Allow",
            "Action": ["logs:CreateLogStream", "logs:PutLogEvents"],
            "Resource": {"Fn::GetAtt": ["LiveLogs", "Arn"]},
        },
    ]
    resources.update(
        LiveLogs=resource(
            "Logs::LogGroup",
            LogGroupName="/aws/lambda/portfolio-voice-live",
            RetentionInDays=7,
        ),
        LiveRole=resource(
            "IAM::Role",
            AssumeRolePolicyDocument=resources["Role"]["Properties"][
                "AssumeRolePolicyDocument"
            ],
            Policies=[
                {
                    "PolicyName": "LiveOnly",
                    "PolicyDocument": {
                        "Version": "2012-10-17",
                        "Statement": live_actions,
                    },
                }
            ],
        ),
        Live=resource(
            "Lambda::Function",
            FunctionName="portfolio-voice-live",
            Runtime="nodejs24.x",
            Handler="index.handler",
            Code={"ZipFile": (ROOT / "live.cjs").read_text(encoding="utf8")},
            MemorySize=512,
            Timeout=32,
            ReservedConcurrentExecutions=4,
            Role={"Fn::GetAtt": ["LiveRole", "Arn"]},
            Environment={"Variables": {"TURN": function, "ORIGINS": ",".join(origins)}},
        ),
        LiveUrl=resource(
            "Lambda::Url",
            TargetFunctionArn=live,
            AuthType="NONE",
            InvokeMode="RESPONSE_STREAM",
            Cors={
                "AllowOrigins": origins,
                "AllowMethods": ["POST"],
                "AllowHeaders": ["content-type", "x-call-session", "x-call-topic"],
                "MaxAge": 600,
            },
        ),
        LiveUrlInvoke=resource(
            "Lambda::Permission",
            FunctionName=live,
            Principal="*",
            Action="lambda:InvokeFunctionUrl",
            FunctionUrlAuthType="NONE",
        ),
        LiveInvoke=resource(
            "Lambda::Permission",
            FunctionName=live,
            Principal="*",
            Action="lambda:InvokeFunction",
            InvokedViaFunctionUrl=True,
        ),
    )
    return {
        "Resources": resources,
        "Outputs": {
            "LiveURL": {"Value": {"Fn::GetAtt": ["LiveUrl", "FunctionUrl"]}},
            "URL": {"Value": {"Fn::Sub": "${Api.ApiEndpoint}/turn"}},
        },
    }


def deploy():
    cf = boto3.client("cloudformation", region_name=REGION)
    ssm = boto3.client("ssm", region_name=REGION)
    body = json.dumps(template(package()), ensure_ascii=False)
    cf.validate_template(TemplateBody=body)
    try:
        ssm.get_parameter(Name=KEY)
    except ssm.exceptions.ParameterNotFound:
        ssm.put_parameter(
            Name=KEY,
            Type="SecureString",
            Value=os.environ["ELEVENLABS_API_KEY"],
            Overwrite=False,
        )
    try:
        ssm.get_parameter(Name=PROFILE_KEY)
    except ssm.exceptions.ParameterNotFound:
        ssm.put_parameter(
            Name=PROFILE_KEY,
            Type="SecureString",
            Value=os.environ["YARBA_PORTFOLIO_TOKEN"],
            Overwrite=False,
        )
    try:
        ssm.get_parameter(Name=VOICE_KEY)
    except ssm.exceptions.ParameterNotFound:
        ssm.put_parameter(
            Name=VOICE_KEY,
            Type="SecureString",
            Value=os.environ["ELEVENLABS_VOICE_ID"],
            Overwrite=False,
        )
    options = dict(StackName=STACK, TemplateBody=body, Capabilities=["CAPABILITY_IAM"])
    try:
        cf.create_stack(**options)
        action = "create"
    except cf.exceptions.AlreadyExistsException:
        try:
            cf.update_stack(**options)
            action = "update"
        except cf.exceptions.ClientError as e:
            if "No updates" not in str(e):
                raise
            action = None
    if action:
        cf.get_waiter(f"stack_{action}_complete").wait(
            StackName=STACK, WaiterConfig={"Delay": 5, "MaxAttempts": 90}
        )
    for output in cf.describe_stacks(StackName=STACK)["Stacks"][0]["Outputs"]:
        print(output["OutputKey"], output["OutputValue"])


if __name__ == "__main__":
    deploy()
